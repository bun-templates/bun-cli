import { describe, expect, test } from "bun:test";
import { join } from "node:path";

const root = join(import.meta.dir, "..");

async function cli(...args: string[]) {
  const proc = Bun.spawn([process.execPath, "src/cli.ts", ...args], { cwd: root, stdout: "pipe", stderr: "pipe" });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { stdout, stderr, exitCode };
}

describe("cli", () => {
  test("--help exits 0", async () => {
    const { stdout, exitCode } = await cli("--help");
    expect(exitCode).toBe(0);
    expect(stdout).toContain("Usage: repo <command>");
  });

  test("no command is a usage error", async () => {
    expect((await cli()).exitCode).toBe(2);
  });

  test("unknown command and unknown flag exit 2 on stderr", async () => {
    const unknown = await cli("nope");
    expect(unknown.exitCode).toBe(2);
    expect(unknown.stderr).toContain("unknown command: nope");

    const flag = await cli("status", "--bogus");
    expect(flag.exitCode).toBe(2);
    expect(flag.stderr).toContain("Usage: repo status");
  });

  test("command --help prints command usage", async () => {
    const { stdout, exitCode } = await cli("deps", "--help");
    expect(exitCode).toBe(0);
    expect(stdout).toContain("Usage: repo deps");
  });
});
