import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { ensureSyntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { afterEach, describe, expect, it, vi } from "vitest";
import { tableExtension } from "./table-extension";

const views: EditorView[] = [];

const TABLE = "| Name | Qty |\n| :--- | ---: |\n| Apple | 3 |\n| Pear |";
const DOC = `before\n\n${TABLE}\n\nafter`;
const TABLE_FROM = DOC.indexOf("| Name");
const TABLE_TO = TABLE_FROM + TABLE.length;

function mount(doc: string, anchor: number, head = anchor) {
  const parent = document.createElement("div");
  document.body.appendChild(parent);
  const state = EditorState.create({
    doc,
    selection: { anchor, head },
    extensions: [markdown({ base: markdownLanguage }), tableExtension()],
  });
  ensureSyntaxTree(state, state.doc.length, 5000);
  const view = new EditorView({ parent, state });
  views.push(view);
  return view;
}

const grid = (view: EditorView) => view.dom.querySelector<HTMLTableElement>(".cm-live-table");
const text = (view: EditorView) => view.contentDOM.textContent ?? "";

afterEach(() => {
  vi.restoreAllMocks();
  while (views.length) {
    const view = views.pop()!;
    view.dom.parentElement?.remove();
    view.destroy();
  }
});

describe("table grid", () => {
  it("draws the table as a grid with a header, alignment and padded ragged rows", () => {
    const view = mount(DOC, 0);
    const table = grid(view)!;
    expect([...table.querySelectorAll("th")].map((c) => c.textContent)).toEqual(["Name", "Qty"]);
    expect([...table.querySelectorAll("tbody tr")].map((row) => [...row.children].map((c) => c.textContent))).toEqual([
      ["Apple", "3"],
      ["Pear", ""],
    ]);
    expect(table.querySelectorAll("th")[1].style.textAlign).toBe("right");
    expect(table.querySelectorAll("th")[0].scope).toBe("col");
    // The pipes are not on screen, and the document is untouched.
    expect(text(view)).not.toContain("|");
    expect(view.state.doc.toString()).toBe(DOC);
  });

  it("shows a pipe that was escaped in a cell", () => {
    const doc = "| a |\n| - |\n| x \\| y |\n\nafter";
    const view = mount(doc, doc.length);
    expect(grid(view)!.querySelector("td")!.textContent).toBe("x | y");
  });

  it("puts a cell's text in the grid as text, never as HTML", () => {
    const doc = "| a |\n| - |\n| <img src=x onerror=alert(1)> |\n\nafter";
    const view = mount(doc, doc.length);
    expect(grid(view)!.querySelector("img")).toBeNull();
    expect(grid(view)!.querySelector("td")!.textContent).toBe("<img src=x onerror=alert(1)>");
  });

  it.each([
    ["on the header row", TABLE_FROM + 3],
    ["on the alignment row", TABLE_FROM + 20],
    ["on the last row", TABLE_TO - 2],
    ["at the very start of the table", TABLE_FROM],
    ["at the very end of the table", TABLE_TO],
  ])("shows the raw table with the caret %s", (_label, caret) => {
    const view = mount(DOC, caret);
    expect(grid(view)).toBeNull();
    expect(text(view)).toContain("| Name | Qty |");
  });

  it("shows the raw table when a selection reaches into it", () => {
    expect(grid(mount(DOC, 2, TABLE_FROM + 5))).toBeNull();
  });

  it("does not count a selection that only reaches the start of the line after the table", () => {
    const view = mount(DOC, TABLE_FROM, TABLE_TO + 1);
    expect(grid(view)).toBeNull(); // it starts inside the table
    const after = mount(DOC, TABLE_TO + 1, TABLE_TO + 2);
    expect(grid(after)).not.toBeNull();
  });

  it("flips to the grid when the caret leaves, and back when it returns", () => {
    const view = mount(DOC, TABLE_FROM + 3);
    expect(grid(view)).toBeNull();
    view.dispatch({ selection: { anchor: DOC.length } });
    expect(grid(view)).not.toBeNull();
    view.dispatch({ selection: { anchor: TABLE_FROM + 3 } });
    expect(grid(view)).toBeNull();
  });

  it("redraws when the table is edited from outside the caret's table", () => {
    const view = mount(DOC, DOC.length);
    view.dispatch({ changes: { from: TABLE_FROM + 2, insert: "XX" } });
    expect(grid(view)!.querySelector("th")!.textContent).toBe("XXName");
  });

  it("leaves lines that are not a table alone", () => {
    const view = mount("| just | text |\n\nafter", 20);
    expect(grid(view)).toBeNull();
    expect(text(view)).toContain("| just | text |");
  });

  it("leaves a table inside a quote or list as raw markdown", () => {
    const view = mount("> | a |\n> | - |\n> | 1 |\n\nafter", 30);
    expect(grid(view)).toBeNull();
  });

  it("is drawn with a real table so assistive technology reads rows and columns", () => {
    expect(grid(mount(DOC, 0))!.tagName).toBe("TABLE");
  });
});

describe("moving in and out with the arrow keys", () => {
  const press = (view: EditorView, key: string) =>
    view.contentDOM.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

  it("ArrowDown from the line above puts the caret on the header row, revealing the table", () => {
    const view = mount("intro\n" + TABLE + "\n\nafter", 3);
    expect(grid(view)).not.toBeNull();
    // Layout is not available here, so say what the editor's own move would do: leave the line.
    vi.spyOn(view, "moveVertically").mockReturnValue({ head: 7 } as never);
    press(view, "ArrowDown");
    expect(view.state.selection.main.head).toBe(6 + 3); // same column on the header row
    expect(grid(view)).toBeNull();
  });

  it("ArrowUp from the line below puts the caret on the last row", () => {
    // The blank line that ends the table is the line directly below it.
    const doc = TABLE + "\n\nafter";
    const view = mount(doc, TABLE.length + 1);
    vi.spyOn(view, "moveVertically").mockReturnValue({ head: TABLE.length - 1 } as never);
    press(view, "ArrowUp");
    const lastLine = TABLE.indexOf("| Pear");
    expect(view.state.selection.main.head).toBe(lastLine); // same column (0) on the last row
    expect(grid(view)).toBeNull();
  });

  it("does not step into the table when the move stays inside a wrapped line", () => {
    const view = mount("intro\n" + TABLE, 3);
    vi.spyOn(view, "moveVertically").mockReturnValue({ head: 4 } as never);
    press(view, "ArrowDown");
    expect(view.state.selection.main.head).toBe(3);
  });

  it("ArrowRight and ArrowLeft reach the table edge on their own", () => {
    // Caret at the end of the line above: the next position is the table's first character, inside it.
    const view = mount("intro\n" + TABLE, 5);
    view.dispatch({ selection: { anchor: 6 } });
    expect(grid(view)).toBeNull();
  });
});
