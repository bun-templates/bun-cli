import { describe, expect, test } from "bun:test";
import { run, SERVICE } from "../src/commands/token.ts";

const name = `test-${process.pid}`;

// Bun.secrets needs a keychain (macOS Keychain, libsecret, Credential Manager).
// Probe once and skip the round trip where none is available, for example in CI.
const supported = await (async () => {
  try {
    await Bun.secrets.get({ service: SERVICE, name });
    return true;
  } catch {
    return false;
  }
})();

describe("token", () => {
  test.skipIf(!supported)("set, get and delete round trip", async () => {
    expect(await run(["set", name, "--value", "s3cret"])).toBe(0);
    expect(await Bun.secrets.get({ service: SERVICE, name })).toBe("s3cret");
    expect(await run(["get", name])).toBe(0);
    expect(await run(["delete", name])).toBe(0);
    expect(await Bun.secrets.get({ service: SERVICE, name })).toBeNull();
    expect(await run(["get", name])).toBe(1);
    expect(await run(["delete", name])).toBe(1);
  });

  test("usage errors are thrown for missing arguments", async () => {
    await expect(run([])).rejects.toThrow(/needs an action/);
    await expect(run(["get"])).rejects.toThrow(/needs a name/);
  });
});
