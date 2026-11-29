/*
 * A GFM table read from its source lines, for the grid Live mode draws over it. Cells are kept as
 * the plain text between the pipes: formatting inside a cell shows as written until the caret
 * enters the table and reveals the markdown. The table's extent comes from the Lezer tree; this
 * only splits the lines, so it never needs a markdown renderer.
 */

export type TableAlign = "left" | "center" | "right" | null;

export interface TableModel {
  header: string[];
  align: TableAlign[];
  rows: string[][];
}

const BACKSLASH = String.fromCharCode(92);

/** Splits one row on its unescaped pipes. An escaped pipe stays in its cell (as a plain pipe); other escapes are kept as written. */
function splitRow(line: string): string[] {
  const text = line.trim();
  const cells: string[] = [];
  let cell = "";
  let endsWithOuterPipe = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    endsWithOuterPipe = false;
    if (char === BACKSLASH && text[i + 1] === "|") {
      cell += "|";
      i++;
    } else if (char === BACKSLASH && i + 1 < text.length) {
      cell += char + text[i + 1];
      i++;
    } else if (char === "|") {
      cells.push(cell);
      cell = "";
      endsWithOuterPipe = i === text.length - 1;
    } else {
      cell += char;
    }
  }
  // A trailing pipe closes the last cell; without one, the text after the last pipe is a cell.
  if (!endsWithOuterPipe) cells.push(cell);
  // A leading pipe leaves an empty piece in front, which is not a cell.
  if (text.startsWith("|")) cells.shift();
  return cells.map((value) => value.trim());
}

function alignment(cell: string): TableAlign | undefined {
  if (!/^:?-+:?$/.test(cell)) return undefined;
  const left = cell.startsWith(":");
  const right = cell.endsWith(":");
  if (left && right) return "center";
  return left ? "left" : right ? "right" : null;
}

/** Returns null when the lines are not a table (no alignment row, or one of a different width). */
export function parseTable(lines: readonly string[]): TableModel | null {
  if (lines.length < 2) return null;
  const header = splitRow(lines[0]);
  const marks = splitRow(lines[1]).map(alignment);
  if (header.length === 0 || marks.length !== header.length || marks.some((mark) => mark === undefined)) return null;

  const rows = lines.slice(2).map((line) => {
    const cells = splitRow(line).slice(0, header.length);
    while (cells.length < header.length) cells.push("");
    return cells;
  });
  return { header, align: marks as TableAlign[], rows };
}
