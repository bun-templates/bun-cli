import { homedir } from "node:os";
import { join } from "node:path";

/** Directory for config files, honoring XDG_CONFIG_HOME. */
export function configDir(): string {
  const xdg = process.env.XDG_CONFIG_HOME;
  const base = xdg && xdg.length > 0 ? xdg : join(homedir(), ".config");
  return join(base, "repo");
}

/** Path to config.toml. REPO_CONFIG overrides it (tests use this). */
export function configPath(): string {
  return process.env.REPO_CONFIG ?? join(configDir(), "config.toml");
}
