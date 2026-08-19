import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { $ } from "bun";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { collectStatus, formatStatus, NotARepoError, parsePorcelain } from "../src/commands/status.ts";

let dir: string;
const git = (...args: string[]) => $`git -c user.name=test -c user.email=test@example.com ${args}`.cwd(dir).quiet();

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "repo-status-"));
  await git("init", "-b", "main");
  await Bun.write(join(dir, "a.txt"), "one\n");
  await git("add", "a.txt");
  await git("commit", "-m", "first");
  await Bun.write(join(dir, "a.txt"), "two\n"); // modified
  await Bun.write(join(dir, "b.txt"), "new\n"); // staged
  await git("add", "b.txt");
  await Bun.write(join(dir, "c.txt"), "loose\n"); // untracked
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("status", () => {
  test("collects counts from a real repository", async () => {
    const status = await collectStatus(dir);
    expect(status.branch).toBe("main");
    expect(status.upstream).toBeNull();
    expect(status.staged).toBe(1);
    expect(status.modified).toBe(1);
    expect(status.untracked).toBe(1);
    expect(status.stashes).toBe(0);
    expect(status.lastCommit).toMatch(/^[0-9a-f]{7,}  .*  first$/);
  });

  test("rejects directories that are not repositories", async () => {
    const plain = mkdtempSync(join(tmpdir(), "repo-plain-"));
    try {
      await expect(collectStatus(plain)).rejects.toBeInstanceOf(NotARepoError);
    } finally {
      rmSync(plain, { recursive: true, force: true });
    }
  });

  test("parses ahead/behind and renames", () => {
    const status = parsePorcelain(
      [
        "# branch.oid abc",
        "# branch.head feature",
        "# branch.upstream origin/feature",
        "# branch.ab +3 -1",
        "1 M. N... 100644 100644 100644 0 0 staged.txt",
        "1 .M N... 100644 100644 100644 0 0 dirty.txt",
        "1 MM N... 100644 100644 100644 0 0 both.txt",
        "2 R. N... 100644 100644 100644 0 0 R100 new.txt\told.txt",
        "u UU N... 100644 100644 100644 100644 0 0 0 conflict.txt",
        "? loose.txt",
        "",
      ].join("\n"),
    );
    expect(status).toMatchObject({
      branch: "feature",
      upstream: "origin/feature",
      ahead: 3,
      behind: 1,
      staged: 3,
      modified: 2,
      conflicts: 1,
      untracked: 1,
    });
  });

  test("formats an aligned table with and without color", async () => {
    const status = await collectStatus(dir);
    const plain = formatStatus(status, false);
    expect(plain).not.toContain("\x1b[");
    expect(plain).toContain("branch          main");
    const colored = formatStatus(status, true);
    expect(colored).toContain(Bun.color("cyan", "ansi") ?? "");
  });
});
