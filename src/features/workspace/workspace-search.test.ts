import { describe, expect, it } from "vitest";
import type { DocumentTab } from "../../store/document/types";
import {
  defaultWorkspaceFindOptions,
  replaceInContent,
  searchWorkspace,
  type WorkspaceFindOptions,
} from "./workspace-search";

const doc = (id: string, content: string, filePath: string | null = null): DocumentTab => ({
  id,
  content,
  filePath,
  isDirty: false,
});

const options = (overrides: Partial<WorkspaceFindOptions> = {}): WorkspaceFindOptions => ({
  ...defaultWorkspaceFindOptions,
  ...overrides,
});

describe("searchWorkspace", () => {
  it("finds matches across multiple documents with file, line and context", () => {
    const documents = [
      doc("document-1", "alpha\nbeta\nalpha gamma\n"),
      doc("document-2", "delta\nalpha\nalpha\n"),
      doc("document-3", "no match here\n"),
    ];

    const results = searchWorkspace(documents, options({ search: "alpha" }));

    expect(results).toHaveLength(2);
    expect(results[0].documentId).toBe("document-1");
    expect(results[0].matchCount).toBe(2);
    expect(results[0].matches[0]).toMatchObject({ line: 1, matchText: "alpha" });
    expect(results[0].matches[1]).toMatchObject({ line: 3, matchText: "alpha" });
    expect(results[1].documentId).toBe("document-2");
    expect(results[1].matchCount).toBe(2);
    expect(results[1].matches[0]).toMatchObject({ line: 2 });
    expect(results[1].matches[1]).toMatchObject({ line: 3 });
  });

  it("reports the file name and path for each result", () => {
    const results = searchWorkspace([doc("document-1", "foo", "/home/user/notes.md")], options({ search: "foo" }));

    expect(results[0].fileName).toBe("notes.md");
    expect(results[0].filePath).toBe("/home/user/notes.md");
  });

  it("shows 'Untitled' for documents without a path", () => {
    const results = searchWorkspace([doc("document-1", "foo")], options({ search: "foo" }));

    expect(results[0].fileName).toBe("Untitled");
    expect(results[0].filePath).toBeNull();
  });

  it("matches case-insensitively by default", () => {
    const results = searchWorkspace([doc("document-1", "CAT cat")], options({ search: "cat" }));

    expect(results[0].matchCount).toBe(2);
  });

  it("matches case-sensitively when asked", () => {
    const results = searchWorkspace([doc("document-1", "CAT cat")], options({ search: "cat", caseSensitive: true }));

    expect(results[0].matchCount).toBe(1);
    expect(results[0].matches[0].line).toBe(1);
  });

  it("matches whole words only when asked", () => {
    const results = searchWorkspace([doc("document-1", "cat concatenate cat")], options({ search: "cat", wholeWord: true }));

    expect(results[0].matchCount).toBe(2);
  });

  it("supports regular expression searches", () => {
    const results = searchWorkspace([doc("document-1", "item1\nitem2\nitem10\n")], options({ search: "item\\d+", regexp: true }));

    expect(results[0].matchCount).toBe(3);
  });

  it("returns no results for an empty search", () => {
    const results = searchWorkspace([doc("document-1", "foo")], options({ search: "" }));

    expect(results).toEqual([]);
  });

  it("returns no results when there are no matches", () => {
    const results = searchWorkspace([doc("document-1", "foo")], options({ search: "zzz" }));

    expect(results).toEqual([]);
  });

  it("treats an invalid regular expression as no results", () => {
    const results = searchWorkspace([doc("document-1", "foo")], options({ search: "[", regexp: true }));

    expect(results).toEqual([]);
  });

  it("maps each match to the correct line and line text", () => {
    const results = searchWorkspace([doc("document-1", "first\nsecond alpha\nthird")], options({ search: "alpha" }));

    expect(results[0].matches[0]).toMatchObject({
      line: 2,
      lineText: "second alpha",
      matchText: "alpha",
      lineFrom: 6,
    });
  });
});

describe("replaceInContent", () => {
  it("replaces every match and returns the count", () => {
    const { newContent, count } = replaceInContent("foo bar foo baz", options({ search: "foo", replace: "qux" }));

    expect(newContent).toBe("qux bar qux baz");
    expect(count).toBe(2);
  });

  it("returns the content unchanged when there are no matches", () => {
    const { newContent, count } = replaceInContent("foo bar", options({ search: "zzz", replace: "qux" }));

    expect(newContent).toBe("foo bar");
    expect(count).toBe(0);
  });

  it("returns the content unchanged for an empty search", () => {
    const { newContent, count } = replaceInContent("foo bar", options({ search: "", replace: "qux" }));

    expect(newContent).toBe("foo bar");
    expect(count).toBe(0);
  });

  it("replaces case-sensitively when asked", () => {
    const { newContent } = replaceInContent("Foo foo FOO", options({ search: "foo", replace: "x", caseSensitive: true }));

    expect(newContent).toBe("Foo x FOO");
  });

  it("replaces whole words only when asked", () => {
    const { newContent } = replaceInContent("foo foobar foo", options({ search: "foo", replace: "x", wholeWord: true }));

    expect(newContent).toBe("x foobar x");
  });

  it("replaces regexp matches literally", () => {
    const { newContent } = replaceInContent(
      "item1 item2",
      options({ search: "item\\d+", regexp: true, replace: "X" }),
    );

    expect(newContent).toBe("X X");
  });

  it("leaves the content unchanged for an invalid regular expression", () => {
    const { newContent } = replaceInContent("foo", options({ search: "[", regexp: true, replace: "x" }));

    expect(newContent).toBe("foo");
  });
});
