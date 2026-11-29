import { describe, expect, it } from "vitest";
import { parseTable } from "./table-model";

describe("parseTable", () => {
  it("reads a header, an alignment row and body rows", () => {
    expect(parseTable(["| Name | Qty |", "| --- | --- |", "| Apple | 3 |", "| Pear | 5 |"])).toEqual({
      header: ["Name", "Qty"],
      align: [null, null],
      rows: [
        ["Apple", "3"],
        ["Pear", "5"],
      ],
    });
  });

  it("reads left, centre and right alignment from the colons", () => {
    const table = parseTable(["| a | b | c | d |", "| :--- | :---: | ---: | --- |"]);
    expect(table?.align).toEqual(["left", "center", "right", null]);
  });

  it("works without outer pipes and with uneven spacing", () => {
    expect(parseTable(["a|b", "-|-", " 1 |2"])).toEqual({
      header: ["a", "b"],
      align: [null, null],
      rows: [["1", "2"]],
    });
  });

  it("pads a short row with empty cells and drops cells beyond the header", () => {
    const table = parseTable(["| a | b | c |", "|---|---|---|", "| 1 |", "| 1 | 2 | 3 | 4 |"]);
    expect(table?.rows).toEqual([
      ["1", "", ""],
      ["1", "2", "3"],
    ]);
  });

  it("keeps an escaped pipe inside its cell and shows it as a pipe", () => {
    const table = parseTable(["| expr | meaning |", "| --- | --- |", "| a \\| b | or |"]);
    expect(table?.rows).toEqual([["a | b", "or"]]);
  });

  it("keeps other backslashes as written", () => {
    const table = parseTable(["| a |", "| - |", "| C:\\dir \\* |"]);
    expect(table?.rows).toEqual([["C:\\dir \\*"]]);
  });

  it("keeps empty cells in the middle and at the edges", () => {
    const table = parseTable(["| a | b | c |", "|---|---|---|", "|  | x |  |"]);
    expect(table?.rows).toEqual([["", "x", ""]]);
  });

  it("is not a table when the alignment row is missing, malformed or the wrong width", () => {
    expect(parseTable(["| a | b |"])).toBeNull();
    expect(parseTable(["| a | b |", "| x | y |"])).toBeNull();
    expect(parseTable(["| a | b |", "| --- |"])).toBeNull();
  });
});
