import { parseCommandArgs, UsageError } from "../args.ts";
import { configPath } from "../paths.ts";

export const usage = `Usage: repo config [get <key> | set <key> <value> | path]

Show or edit ~/.config/repo/config.toml (XDG_CONFIG_HOME and REPO_CONFIG are honored).

  repo config              print the whole config file
  repo config get color    print one value
  repo config set color false
  repo config path         print the config file location
`;

export interface Config {
  color: boolean;
  default_remote: string;
  [key: string]: string | number | boolean;
}

const defaults: Config = {
  color: true,
  default_remote: "origin",
};

/** Read the config file, falling back to defaults when it does not exist yet. */
export async function loadConfig(): Promise<Config> {
  const file = Bun.file(configPath());
  if (!(await file.exists())) return { ...defaults };
  const parsed = Bun.TOML.parse(await file.text()) as Partial<Config>;
  return { ...defaults, ...parsed } as Config;
}

/** Create the config file with defaults on first use. */
export async function ensureConfigFile(): Promise<void> {
  if (!(await Bun.file(configPath()).exists())) await saveConfig(defaults);
}

export async function saveConfig(config: Config): Promise<void> {
  // Bun.write creates missing parent directories.
  await Bun.write(configPath(), Bun.TOML.stringify(config));
}

/** "true"/"false" become booleans, numeric strings become numbers, the rest stay strings. */
export function coerceValue(raw: string): string | number | boolean {
  if (raw === "true") return true;
  if (raw === "false") return false;
  if (raw.trim() !== "" && Number.isFinite(Number(raw))) return Number(raw);
  return raw;
}

export async function run(args: string[]): Promise<number> {
  const { values, positionals } = parseCommandArgs(args, {});
  if (values.help) {
    console.log(usage);
    return 0;
  }

  const [action, key, value] = positionals;

  switch (action) {
    case undefined: {
      await ensureConfigFile();
      process.stdout.write(await Bun.file(configPath()).text());
      return 0;
    }
    case "path": {
      console.log(configPath());
      return 0;
    }
    case "get": {
      if (!key) throw new UsageError("config get needs a key");
      const config = await loadConfig();
      if (!(key in config)) {
        console.error(`unknown config key: ${key}`);
        return 1;
      }
      console.log(String(config[key]));
      return 0;
    }
    case "set": {
      if (!key || value === undefined) throw new UsageError("config set needs a key and a value");
      const config = await loadConfig();
      const coerced = coerceValue(value);
      if (key in defaults && typeof coerced !== typeof defaults[key]) {
        console.error(`${key} must be a ${typeof defaults[key]}`);
        return 1;
      }
      config[key] = coerced;
      await saveConfig(config);
      console.log(`${key} = ${JSON.stringify(config[key])}`);
      return 0;
    }
    default:
      throw new UsageError(`unknown config action: ${action}`);
  }
}
