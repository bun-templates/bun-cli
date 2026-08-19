import { describe, expect, test } from "bun:test";
import { paint, renderTable } from "../src/table.ts";

describe("renderTable", () => {
  test("aligns columns by terminal width, not string length", () => {
    const out = renderTable({
      header: ["name", "n"],
      rows: [
        ["plain", "1"],
        ["emoji 👩‍👩‍👧‍👦", "2"],
        ["日本語", "3"],
        [paint("colored", "red"), "4"],
      ],
      color: false,
    });
    const lines = out.split("\n");
    // The last column is one character wide everywhere, so if the first column
    // is padded correctly every line ends at the same terminal column.
    const widths = new Set(lines.map((line) => Bun.stringWidth(line)));
    expect(widths.size).toBe(1);
    expect(lines[1]).toMatch(/^-+  -$/);
  });

  test("right aligns when asked", () => {
    const out = renderTable({ rows: [["a", "1"], ["bb", "100"]], align: ["left", "right"] });
    expect(out).toBe("a     1\nbb  100");
  });

  test("emits no escape codes when color is off", () => {
    const out = renderTable({ header: ["h"], rows: [["x"]], color: false });
    expect(out).not.toContain("\x1b[");
    expect(paint("x", "red", false)).toBe("x");
  });

  test("paint wraps text in an ansi color from Bun.color", () => {
    const painted = paint("hi", "#ff0000");
    expect(painted).toBe(`${Bun.color("#ff0000", "ansi")}hi\x1b[0m`);
    expect(Bun.stringWidth(painted)).toBe(2);
  });
});
