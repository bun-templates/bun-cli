import { parseCommandArgs, UsageError } from "../args.ts";

export const usage = `Usage: repo token <set|get|delete> <name> [--value <token>]

Store tokens in the operating system keychain with Bun.secrets.

  repo token set github --value ghp_xxx   store a token
  echo ghp_xxx | repo token set github    read the token from stdin instead
  repo token get github                   print it
  repo token delete github                remove it
`;

/** Keychain service name every token is stored under. */
export const SERVICE = "repo-cli";

export async function run(args: string[]): Promise<number> {
  const { values, positionals } = parseCommandArgs(args, {
    value: { type: "string" },
  });
  if (values.help) {
    console.log(usage);
    return 0;
  }

  const [action, name] = positionals;
  if (!action) throw new UsageError("token needs an action: set, get or delete");
  if (!name) throw new UsageError(`token ${action} needs a name`);

  switch (action) {
    case "set": {
      const value = values.value ?? (await readStdin());
      if (!value) {
        console.error("no token given: pass --value or pipe it on stdin");
        return 1;
      }
      await Bun.secrets.set({ service: SERVICE, name, value });
      console.log(`stored token ${name}`);
      return 0;
    }
    case "get": {
      const value = await Bun.secrets.get({ service: SERVICE, name });
      if (value === null) {
        console.error(`no token named ${name}`);
        return 1;
      }
      console.log(value);
      return 0;
    }
    case "delete": {
      const deleted = await Bun.secrets.delete({ service: SERVICE, name });
      if (!deleted) {
        console.error(`no token named ${name}`);
        return 1;
      }
      console.log(`deleted token ${name}`);
      return 0;
    }
    default:
      throw new UsageError(`unknown token action: ${action}`);
  }
}

/** Read the whole of stdin so the token never appears in shell history. */
async function readStdin(): Promise<string> {
  if (process.stdin.isTTY) console.error("reading token from stdin, finish with Ctrl-D");
  return (await Bun.stdin.text()).trim();
}
