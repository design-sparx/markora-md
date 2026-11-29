import { describe, expect, it } from "vitest";
import { resolveImageSource } from "./image-source";

const toUrl = (path: string) => `asset:${path}`;
const desktop = (documentPath: string | null) => ({ documentPath, localFileUrl: toUrl });
const web = { documentPath: null, localFileUrl: () => null };

describe("resolveImageSource", () => {
  it("loads http, https and image data URLs as they are", () => {
    expect(resolveImageSource("https://example.com/a.png", web)).toEqual({ kind: "load", url: "https://example.com/a.png" });
    expect(resolveImageSource("http://example.com/a.png", web)).toEqual({ kind: "load", url: "http://example.com/a.png" });
    expect(resolveImageSource("data:image/png;base64,AAAA", web)).toEqual({
      kind: "load",
      url: "data:image/png;base64,AAAA",
    });
  });

  it("resolves a relative path against the document folder", () => {
    expect(resolveImageSource("img/cat.png", desktop("C:\\notes\\todo.md"))).toEqual({
      kind: "load",
      url: "asset:C:\\notes\\img\\cat.png",
    });
    expect(resolveImageSource("./img/cat.png", desktop("/home/me/notes/todo.md"))).toEqual({
      kind: "load",
      url: "asset:/home/me/notes/img/cat.png",
    });
  });

  it("tidies .. segments and drops a query or fragment", () => {
    expect(resolveImageSource("../pics/cat.png?v=2#x", desktop("/home/me/notes/todo.md"))).toEqual({
      kind: "load",
      url: "asset:/home/me/pics/cat.png",
    });
  });

  it("is unavailable, not loaded, when a relative path has no folder to resolve against", () => {
    expect(resolveImageSource("img/cat.png", desktop(null))).toEqual({ kind: "unavailable" });
    expect(resolveImageSource("img/cat.png", web)).toEqual({ kind: "unavailable" });
  });

  it("is unavailable when the source is empty", () => {
    expect(resolveImageSource("", web)).toEqual({ kind: "unavailable" });
  });

  it.each([
    "javascript:alert(1)",
    "file:///C:/secret.png",
    "data:text/html,<script>alert(1)</script>",
    "ftp://example.com/a.png",
    "blob:https://example.com/x",
    "//example.com/a.png",
    "/etc/passwd",
    "C:\\secret.png",
    "#top",
  ])("never loads %s", (src) => {
    expect(resolveImageSource(src, desktop("/home/me/notes/todo.md"))).toEqual({ kind: "unsafe" });
  });
});
