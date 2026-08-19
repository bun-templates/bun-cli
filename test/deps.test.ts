import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { compareDeps } from "../src/commands/deps.ts";

const fixture = join(import.meta.dir, "fixtures", "sample");

describe("compareDeps", () => {
  test("compares declared ranges to locked versions", async () => {
    const rows = await compareDeps(fixture);
    const byName = Object.fromEntries(rows.map((row) => [row.name, row]));

    expect(rows.map((row) => row.name)).toEqual(["@types/bun", "chalk", "ghost-pkg", "is-odd", "left-pad"]);
    expect(byName["left-pad"]).toMatchObject({ declared: "^1.3.0", locked: "1.3.0", status: "ok" });
    expect(byName["@types/bun"]).toMatchObject({ locked: "1.3.14", status: "ok" });
    expect(byName["chalk"]).toMatchObject({ locked: "4.1.2", status: "mismatch", drift: "older" });
    expect(byName["is-odd"]).toMatchObject({ locked: "3.1.0", status: "mismatch", drift: "newer" });
    expect(byName["ghost-pkg"]).toMatchObject({ locked: null, status: "missing" });
  });

  test("the cli prints json with --json", async () => {
    const proc = Bun.spawn([process.execPath, "src/cli.ts", "deps", fixture, "--json"], {
      cwd: join(import.meta.dir, ".."),
      stdout: "pipe",
      stderr: "pipe",
    });
    const [stdout, exitCode] = await Promise.all([new Response(proc.stdout).text(), proc.exited]);
    const rows = JSON.parse(stdout) as { name: string; status: string }[];
    expect(rows).toHaveLength(5);
    expect(rows.filter((row) => row.status !== "ok")).toHaveLength(3);
    expect(exitCode).toBe(1);
  });
});
