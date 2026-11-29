import { syntaxTree } from "@codemirror/language";
import { type EditorState, type Extension, Prec, type Range, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, keymap, WidgetType } from "@codemirror/view";
import { parseTable, type TableModel } from "./table-model";

/*
 * Draws a markdown table as a grid in Live mode and shows the raw table while the caret or
 * selection is inside it, the same reveal rule as every other element but for the whole table
 * (its rows only make sense together). The grid replaces the table's lines, so it is a block
 * decoration: those may only come from a state field, not from the ViewPlugin the other Live
 * elements use. The text is never changed; the grid is a real <table> for assistive technology.
 *
 * Only tables at the top level of the document get a grid. One inside a list or a quote stays raw.
 */

class TableWidget extends WidgetType {
  constructor(
    readonly model: TableModel,
    /** Lines the table spans, so the editor can estimate its height before it is drawn. */
    readonly lineCount: number,
  ) {
    super();
  }

  eq(other: TableWidget) {
    return JSON.stringify(other.model) === JSON.stringify(this.model);
  }

  get estimatedHeight() {
    return (this.model.rows.length + 1) * ROW_HEIGHT_PX;
  }

  toDOM() {
    const table = document.createElement("table");
    table.className = "cm-live-table";
    const head = table.createTHead().insertRow();
    this.model.header.forEach((text, column) => head.append(cell("th", text, this.model.align[column])));
    const body = table.createTBody();
    for (const row of this.model.rows) {
      const tr = body.insertRow();
      row.forEach((text, column) => tr.append(cell("td", text, this.model.align[column])));
    }
    return table;
  }

  // Let the editor handle clicks: they put the caret in the table, which reveals its markdown.
  ignoreEvent() {
    return false;
  }
}

const ROW_HEIGHT_PX = 34;

function cell(tag: "th" | "td", text: string, align: TableModel["align"][number]) {
  const element = document.createElement(tag);
  // textContent, never HTML: a cell is plain text.
  element.textContent = text;
  if (tag === "th") element.scope = "col";
  if (align) element.style.textAlign = align;
  return element;
}

/** The lines the selection touches, as a span: a selection that ends at column 0 has not entered that line. */
function touchesLines(state: EditorState, from: number, to: number): boolean {
  return state.selection.ranges.some((range) => {
    const endsAtLineStart = !range.empty && range.to === state.doc.lineAt(range.to).from;
    const start = state.doc.lineAt(range.from).from;
    const end = state.doc.lineAt(endsAtLineStart ? range.to - 1 : range.to).to;
    return start <= to && end >= from;
  });
}

interface RenderedTable {
  from: number;
  to: number;
}

function buildTables(state: EditorState): { decorations: DecorationSet; tables: RenderedTable[] } {
  const { doc } = state;
  const ranges: Range<Decoration>[] = [];
  const tables: RenderedTable[] = [];
  syntaxTree(state).iterate({
    enter(node) {
      if (node.name === "Document") return true;
      if (node.name === "Table") {
        const from = doc.lineAt(node.from).from;
        const to = doc.lineAt(node.to).to;
        if (touchesLines(state, from, to)) return false;
        const lines: string[] = [];
        for (let number = doc.lineAt(from).number; number <= doc.lineAt(to).number; number++) lines.push(doc.line(number).text);
        const model = parseTable(lines);
        if (!model) return false;
        ranges.push(Decoration.replace({ widget: new TableWidget(model, lines.length), block: true }).range(from, to));
        tables.push({ from, to });
      }
      // Top-level blocks only: nothing below one is visited, so a rebuild stays cheap on long documents.
      return false;
    },
  });
  return { decorations: Decoration.set(ranges), tables };
}

const tableField = StateField.define<{ decorations: DecorationSet; tables: RenderedTable[] }>({
  create: buildTables,
  update(value, transaction) {
    // The parse can finish after the document first renders, so a new tree also triggers a rebuild.
    const changed =
      transaction.docChanged ||
      !transaction.startState.selection.eq(transaction.state.selection) ||
      syntaxTree(transaction.startState) !== syntaxTree(transaction.state);
    return changed ? buildTables(transaction.state) : value;
  },
  provide: (field) => EditorView.decorations.from(field, (value) => value.decorations),
});

/*
 * A grid is one block, so the editor would step over it. Moving onto its edge instead puts the
 * caret in the table, which reveals the raw rows to move through. Moving left/right already does:
 * it lands on the table's first or last position.
 */
function moveIntoTable(view: EditorView, forward: boolean): boolean {
  const { selection, doc } = view.state;
  const range = selection.main;
  if (!range.empty || selection.ranges.length > 1) return false;
  const line = doc.lineAt(range.head);
  const table = view.state.field(tableField).tables.find((t) => (forward ? t.from === line.to + 1 : t.to === line.from - 1));
  if (!table) return false;
  // Only when the move would leave this line; inside a wrapped line it just goes down a row.
  const next = view.moveVertically(range, forward).head;
  if (forward ? next <= line.to : next >= line.from) return false;

  const column = range.head - line.from;
  const edge = forward ? doc.lineAt(table.from) : doc.lineAt(table.to);
  view.dispatch({
    selection: { anchor: Math.min(edge.from + column, edge.to) },
    scrollIntoView: true,
    userEvent: "select",
  });
  return true;
}

export function tableExtension(): Extension {
  return [
    tableField,
    Prec.high(
      keymap.of([
        { key: "ArrowDown", run: (view) => moveIntoTable(view, true) },
        { key: "ArrowUp", run: (view) => moveIntoTable(view, false) },
      ]),
    ),
    tableTheme,
  ];
}

const tableTheme = EditorView.baseTheme({
  ".cm-live-table": {
    borderCollapse: "collapse",
    margin: "0.4em 0",
    maxWidth: "100%",
    fontSize: "0.95em",
  },
  ".cm-live-table th, .cm-live-table td": {
    border: "1px solid var(--border)",
    padding: "0.35em 0.8em",
    textAlign: "left",
    minWidth: "3em",
  },
  ".cm-live-table th": {
    fontWeight: "700",
    backgroundColor: "color-mix(in oklab, var(--muted) 70%, transparent)",
  },
});
