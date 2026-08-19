import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { coerceValue, ensureConfigFile, loadConfig, run, saveConfig } from "../src/commands/config.ts";
import { configPath } from "../src/paths.ts";

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "repo-config-"));
  // REPO_CONFIG keeps the tests away from the real ~/.config/repo.
  process.env.REPO_CONFIG = join(dir, "nested", "config.toml");
});

afterEach(() => {
  delete process.env.REPO_CONFIG;
  rmSync(dir, { recursive: true, force: true });
});

describe("config", () => {
  test("REPO_CONFIG overrides the config path", () => {
    expect(configPath()).toBe(join(dir, "nested", "config.toml"));
  });

  test("creates the file with defaults on first use", async () => {
    expect(await Bun.file(configPath()).exists()).toBe(false);
    await ensureConfigFile();
    const text = await Bun.file(configPath()).text();
    expect(Bun.TOML.parse(text)).toEqual({ color: true, default_remote: "origin" });
  });

  test("round trips through Bun.TOML.stringify and Bun.TOML.parse", async () => {
    await saveConfig({ color: false, default_remote: "upstream", retries: 3 });
    expect(await loadConfig()).toEqual({ color: false, default_remote: "upstream", retries: 3 });
  });

  test("set and get through the command", async () => {
    expect(await run(["set", "color", "false"])).toBe(0);
    expect(await run(["set", "default_remote", "fork"])).toBe(0);
    expect(await loadConfig()).toMatchObject({ color: false, default_remote: "fork" });
    expect(await run(["get", "default_remote"])).toBe(0);
    expect(await run(["get", "nope"])).toBe(1);
  });

  test("coerces values", () => {
    expect(coerceValue("true")).toBe(true);
    expect(coerceValue("false")).toBe(false);
    expect(coerceValue("42")).toBe(42);
    expect(coerceValue("origin")).toBe("origin");
  });
});
