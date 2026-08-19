#!/usr/bin/env bun
import { UsageError } from "./args.ts";
import * as config from "./commands/config.ts";
import * as deps from "./commands/deps.ts";
import * as status from "./commands/status.ts";
import * as token from "./commands/token.ts";

interface Command {
  usage: string;
  run(args: string[]): Promise<number>;
}

const commands: Record<string, Command> = { status, deps, config, token };

const usage = `Usage: repo <command> [options]

Commands:
  status [path]                      summarize a git working tree
  deps [path] [--json]               compare package.json ranges with bun.lock
  config [get|set|path] ...          read or write ~/.config/repo/config.toml
  token <set|get|delete> <name>      store tokens in the system keychain

Run "repo <command> --help" for details.
`;

// Exit codes: 0 success, 1 error, 2 usage.
async function main(argv: string[]): Promise<number> {
  const [name, ...rest] = argv;

  if (name === undefined || name === "--help" || name === "-h") {
    console.log(usage);
    return name === undefined ? 2 : 0;
  }

  const command = commands[name];
  if (!command) {
    console.error(`unknown command: ${name}\n`);
    console.error(usage);
    return 2;
  }

  try {
    return await command.run(rest);
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(`${error.message}\n`);
      console.error(command.usage);
      return 2;
    }
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

process.exitCode = await main(Bun.argv.slice(2));
