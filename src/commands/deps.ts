import { join, resolve } from "node:path";
import { parseCommandArgs } from "../args.ts";
import { paint, renderTable, useColor } from "../table.ts";
import { loadConfig } from "./config.ts";

export const usage = `Usage: repo deps [path] [--json] [--no-color]

Compare the ranges declared in package.json with the versions pinned in bun.lock.
Exits 1 when any dependency is missing from the lockfile or outside its range.

  --json    print machine readable output
`;

export type DepStatus = "ok" | "mismatch" | "missing";

export interface DepRow {
  name: string;
  declared: string;
  locked: string | null;
  status: DepStatus;
  /** For mismatches: is the locked version older or newer than the range's base version? */
  drift?: "older" | "newer";
}

interface PackageJson {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
}

interface BunLock {
  // Each entry is [ "name@version", registry, meta, integrity ].
  packages?: Record<string, [string, ...unknown[]]>;
}

export async function compareDeps(dir: string): Promise<DepRow[]> {
  const pkg = (await Bun.file(join(dir, "package.json")).json()) as PackageJson;
  // bun.lock is JSONC: it has trailing commas, so JSON.parse would reject it.
  const lock = Bun.JSONC.parse(await Bun.file(join(dir, "bun.lock")).text()) as BunLock;

  const declared = {
    ...pkg.peerDependencies,
    ...pkg.optionalDependencies,
    ...pkg.devDependencies,
    ...pkg.dependencies,
  };

  return Object.entries(declared)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, range]) => {
      const locked = lockedVersion(lock, name);
      if (locked === null) return { name, declared: range, locked, status: "missing" };
      if (Bun.semver.satisfies(locked, range)) return { name, declared: range, locked, status: "ok" };
      const row: DepRow = { name, declared: range, locked, status: "mismatch" };
      const base = baseVersion(range);
      if (base) row.drift = Bun.semver.order(locked, base) < 0 ? "older" : "newer";
      return row;
    });
}

/** "name@1.2.3" -> "1.2.3" (scoped names contain an @ too, so split on the last one). */
function lockedVersion(lock: BunLock, name: string): string | null {
  const entry = lock.packages?.[name];
  if (!entry) return null;
  const spec = entry[0];
  return spec.slice(spec.lastIndexOf("@") + 1);
}

/** "^1.2.3" -> "1.2.3", ">=2.0.0 <3" -> "2.0.0", "*" -> null */
function baseVersion(range: string): string | null {
  const match = range.match(/\d+\.\d+\.\d+(?:-[\w.]+)?/);
  return match ? match[0] : null;
}

export async function run(args: string[]): Promise<number> {
  const { values, positionals } = parseCommandArgs(args, {
    json: { type: "boolean" },
    "no-color": { type: "boolean" },
  });
  if (values.help) {
    console.log(usage);
    return 0;
  }

  const dir = resolve(positionals[0] ?? ".");
  for (const name of ["package.json", "bun.lock"]) {
    if (!(await Bun.file(join(dir, name)).exists())) {
      console.error(`no ${name} in ${dir}`);
      return 1;
    }
  }

  const rows = await compareDeps(dir);
  if (values.json) {
    console.log(JSON.stringify(rows, null, 2));
  } else {
    const color = useColor(values["no-color"], (await loadConfig()).color);
    console.log(
      renderTable({
        header: ["package", "declared", "locked", "status"],
        rows: rows.map((row) => [row.name, row.declared, row.locked ?? "-", statusLabel(row, color)]),
        color,
      }),
    );
  }
  return rows.every((row) => row.status === "ok") ? 0 : 1;
}

function statusLabel(row: DepRow, color: boolean): string {
  switch (row.status) {
    case "ok":
      return paint("ok", "green", color);
    case "missing":
      return paint("missing from lockfile", "red", color);
    case "mismatch":
      return paint(row.drift ? `mismatch (${row.drift})` : "mismatch", "yellow", color);
  }
}
