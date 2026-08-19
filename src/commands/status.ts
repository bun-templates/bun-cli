import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { $ } from "bun";
import { parseCommandArgs } from "../args.ts";
import { paint, renderTable, useColor } from "../table.ts";
import { loadConfig } from "./config.ts";

export const usage = `Usage: repo status [path] [--no-color]

Summarize the working tree of a git repository (defaults to the current directory).
`;

export interface RepoStatus {
  branch: string;
  upstream: string | null;
  ahead: number;
  behind: number;
  staged: number;
  modified: number;
  untracked: number;
  conflicts: number;
  stashes: number;
  lastCommit: string | null;
}

export class NotARepoError extends Error {
  constructor(dir: string) {
    super(`not a git repository: ${dir}`);
  }
}

export async function collectStatus(dir: string): Promise<RepoStatus> {
  if (!existsSync(dir)) throw new Error(`no such directory: ${dir}`);

  // Bun.$ runs git directly, no shell quoting needed. nothrow() lets us read exitCode.
  const porcelain = await $`git status --porcelain=v2 --branch`.cwd(dir).quiet().nothrow();
  if (porcelain.exitCode !== 0) throw new NotARepoError(dir);

  const status = parsePorcelain(porcelain.text());

  const log = await $`git log -1 --format=%h%x09%cr%x09%s`.cwd(dir).quiet().nothrow();
  status.lastCommit = log.exitCode === 0 ? log.text().trim().replaceAll("\t", "  ") : null;

  const stash = await $`git stash list`.cwd(dir).quiet().text();
  status.stashes = stash.split("\n").filter(Boolean).length;

  return status;
}

/** Parse `git status --porcelain=v2 --branch` output. */
export function parsePorcelain(text: string): RepoStatus {
  const status: RepoStatus = {
    branch: "(unknown)",
    upstream: null,
    ahead: 0,
    behind: 0,
    staged: 0,
    modified: 0,
    untracked: 0,
    conflicts: 0,
    stashes: 0,
    lastCommit: null,
  };

  for (const line of text.split("\n")) {
    if (line.startsWith("# branch.head ")) status.branch = line.slice("# branch.head ".length);
    else if (line.startsWith("# branch.upstream ")) status.upstream = line.slice("# branch.upstream ".length);
    else if (line.startsWith("# branch.ab ")) {
      const match = line.match(/\+(\d+) -(\d+)/);
      status.ahead = Number(match?.[1] ?? 0);
      status.behind = Number(match?.[2] ?? 0);
    } else if (line.startsWith("1 ") || line.startsWith("2 ")) {
      // "1 XY ..." where X is the index status and Y the worktree status, "." means unchanged.
      if (line[2] !== ".") status.staged++;
      if (line[3] !== ".") status.modified++;
    } else if (line.startsWith("u ")) status.conflicts++;
    else if (line.startsWith("? ")) status.untracked++;
  }
  return status;
}

export function formatStatus(status: RepoStatus, color: boolean): string {
  const count = (n: number, warn: string) => paint(String(n), n === 0 ? "green" : warn, color);
  const rows = [
    ["branch", paint(status.branch, "cyan", color)],
    ["upstream", status.upstream ?? paint("none", "gray", color)],
    ["ahead / behind", `${count(status.ahead, "yellow")} / ${count(status.behind, "red")}`],
    ["staged", count(status.staged, "green")],
    ["modified", count(status.modified, "yellow")],
    ["untracked", count(status.untracked, "yellow")],
    ["conflicts", count(status.conflicts, "red")],
    ["stashes", count(status.stashes, "yellow")],
    ["last commit", status.lastCommit ?? paint("no commits yet", "gray", color)],
  ];
  return renderTable({ rows, color });
}

export async function run(args: string[]): Promise<number> {
  const { values, positionals } = parseCommandArgs(args, {
    "no-color": { type: "boolean" },
  });
  if (values.help) {
    console.log(usage);
    return 0;
  }

  const dir = resolve(positionals[0] ?? ".");
  const color = useColor(values["no-color"], (await loadConfig()).color);

  try {
    console.log(formatStatus(await collectStatus(dir), color));
    return 0;
  } catch (error) {
    if (error instanceof NotARepoError) {
      console.error(error.message);
      return 1;
    }
    throw error;
  }
}
