import { parseArgs, type ParseArgsConfig } from "node:util";

type Options = NonNullable<ParseArgsConfig["options"]>;

export interface Parsed<O extends Options> {
  values: ReturnType<typeof parseArgs<{ options: O; allowPositionals: true }>>["values"];
  positionals: string[];
}

export class UsageError extends Error {}

const helpOption = { help: { type: "boolean", short: "h" } } as const satisfies Options;

/**
 * Parse flags and positionals with util.parseArgs. Every command gets --help
 * for free. Unknown flags throw a UsageError, which the CLI maps to exit code 2.
 */
export function parseCommandArgs<O extends Options>(args: string[], options: O): Parsed<O & typeof helpOption> {
  try {
    const parsed = parseArgs({
      args,
      options: { ...options, ...helpOption },
      allowPositionals: true,
      strict: true,
    });
    return { values: parsed.values, positionals: parsed.positionals };
  } catch (error) {
    throw new UsageError(error instanceof Error ? error.message : String(error));
  }
}
