export type Align = "left" | "right";

export interface Table {
  rows: string[][];
  /** Optional header row. */
  header?: string[];
  /** Per-column alignment, defaults to left. */
  align?: Align[];
  /** When false, no ANSI codes are emitted at all. */
  color?: boolean;
}

const RESET = "\x1b[0m";
const BOLD = "\x1b[1m";

/** Color unless --no-color was passed, NO_COLOR is set, config disables it, or stdout is not a terminal. */
export function useColor(noColorFlag: boolean | undefined, configColor: boolean): boolean {
  return !noColorFlag && !process.env.NO_COLOR && configColor && process.stdout.isTTY === true;
}

/**
 * Wrap text in an ANSI foreground color. Bun.color accepts any CSS color
 * (names, hex, rgb()) and returns the escape sequence for the "ansi" format.
 */
export function paint(text: string, color: string, enabled = true): string {
  if (!enabled) return text;
  const code = Bun.color(color, "ansi");
  return code ? `${code}${text}${RESET}` : text;
}

export function bold(text: string, enabled = true): string {
  return enabled ? `${BOLD}${text}${RESET}` : text;
}

/** Width in terminal columns. Bun.stringWidth ignores ANSI codes and counts wide characters as 2. */
function width(cell: string): number {
  return Bun.stringWidth(cell);
}

function pad(cell: string, target: number, align: Align): string {
  const fill = " ".repeat(Math.max(0, target - width(cell)));
  return align === "right" ? fill + cell : cell + fill;
}

/** Render rows as aligned columns separated by two spaces. */
export function renderTable({ rows, header, align = [], color = true }: Table): string {
  const all = header ? [header, ...rows] : rows;
  const widths: number[] = [];
  for (const row of all) {
    row.forEach((cell, i) => {
      widths[i] = Math.max(widths[i] ?? 0, width(cell));
    });
  }

  const line = (row: string[]) =>
    row
      .map((cell, i) => pad(cell, widths[i] ?? 0, align[i] ?? "left"))
      .join("  ")
      .trimEnd();

  const lines: string[] = [];
  if (header) {
    lines.push(line(header.map((h) => bold(h, color))));
    lines.push(widths.map((w) => "-".repeat(w)).join("  "));
  }
  for (const row of rows) lines.push(line(row));
  return lines.join("\n");
}
