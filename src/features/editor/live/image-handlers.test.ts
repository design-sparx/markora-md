import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { ensureSyntaxTree } from "@codemirror/language";
import { EditorSelection, EditorState } from "@codemirror/state";
import { describe, expect, it } from "vitest";
import { createLiveHandlers } from "./live-decorations";
import { buildLiveDecorations } from "./live-decorations";
import { type ImageSource, resolveImageSource } from "./image-source";
import { ImagePreviewWidget } from "./image-preview";

const resolve = (documentPath: string | null) => (src: string): ImageSource =>
  resolveImageSource(src, { documentPath, localFileUrl: (path) => `asset:${path}` });

function widgets(doc: string, caret: number, documentPath: string | null = "/notes/todo.md") {
  const state = EditorState.create({
    doc,
    selection: EditorSelection.cursor(caret),
    extensions: [markdown({ base: markdownLanguage })],
  });
  ensureSyntaxTree(state, state.doc.length, 5000);
  const set = buildLiveDecorations(state, [{ from: 0, to: doc.length }], createLiveHandlers({ resolveImage: resolve(documentPath) }));
  const found: { from: number; to: number; widget: ImagePreviewWidget }[] = [];
  set.between(0, doc.length, (from, to, value) => {
    if (value.spec.widget instanceof ImagePreviewWidget) found.push({ from, to, widget: value.spec.widget });
  });
  return found;
}

const AWAY = "\n\nplain";

describe("image previews", () => {
  it("replaces an absolute image with a picture of its url", () => {
    const doc = `![logo](https://example.com/a.png)${AWAY}`;
    const [image] = widgets(doc, doc.length);
    expect([image.from, image.to]).toEqual([0, 34]);
    expect(image.widget).toMatchObject({ url: "https://example.com/a.png", alt: "logo" });
  });

  it("resolves a relative image against the document folder", () => {
    const doc = `![cat](img/cat.png)${AWAY}`;
    expect(widgets(doc, doc.length)[0].widget.url).toBe("asset:/notes/img/cat.png");
  });

  it("draws an image it can't resolve as missing, without a url to request", () => {
    const doc = `![cat](img/cat.png)${AWAY}`;
    const [image] = widgets(doc, doc.length, null);
    expect(image.widget.url).toBeNull();
    expect(image.widget.src).toBe("img/cat.png");
  });

  it("uses the destination without angle brackets or escapes", () => {
    const doc = `![a](<img/my pic.png>)${AWAY}`;
    expect(widgets(doc, doc.length)[0].widget.src).toBe("img/my pic.png");
  });

  it.each(["javascript:alert(1)", "file:///C:/secret.png", "data:text/html,hi", "/etc/passwd"])(
    "leaves %s as text and shows no picture",
    (src) => {
      const doc = `![x](${src})${AWAY}`;
      expect(widgets(doc, doc.length)).toEqual([]);
    },
  );

  it("shows the markdown, not the picture, on the line the caret is on", () => {
    const doc = "![cat](img/cat.png)";
    expect(widgets(doc, 5)).toEqual([]);
  });

  it("leaves reference images and images broken across lines as text", () => {
    const reference = `![cat][ref]\n\n[ref]: img/cat.png${AWAY}`;
    expect(widgets(reference, reference.length)).toEqual([]);
    const split = `![a\nb](https://example.com/a.png)${AWAY}`;
    expect(widgets(split, split.length)).toEqual([]);
  });

  it("finds an image in the middle of a line, and several on one line", () => {
    const doc = `see ![a](https://e.com/1.png) and ![b](https://e.com/2.png)${AWAY}`;
    expect(widgets(doc, doc.length).map((w) => w.widget.alt)).toEqual(["a", "b"]);
  });
});

describe("ImagePreviewWidget", () => {
  const dom = (widget: ImagePreviewWidget) => widget.toDOM() as HTMLElement;

  it("gives every state the same fixed frame, so the layout cannot jump", () => {
    expect(dom(new ImagePreviewWidget("https://e.com/a.png", "a", "x")).className).toContain("cm-live-image");
    expect(dom(new ImagePreviewWidget(null, "a", "x")).className).toContain("cm-live-image");
  });

  it("loads the url into an img with the alt text", () => {
    const frame = dom(new ImagePreviewWidget("https://e.com/a.png", "logo", "x"));
    const img = frame.querySelector("img")!;
    expect(img.getAttribute("src")).toBe("https://e.com/a.png");
    expect(img.alt).toBe("logo");
  });

  it("marks the frame loaded when the image loads", () => {
    const frame = dom(new ImagePreviewWidget("https://e.com/a.png", "logo", "x"));
    frame.querySelector("img")!.dispatchEvent(new Event("load"));
    expect(frame.classList.contains("cm-live-image-loaded")).toBe(true);
  });

  it("swaps a failed image for a labelled placeholder in the same frame", () => {
    const frame = dom(new ImagePreviewWidget("asset:/missing.png", "cat", "img/missing.png"));
    frame.querySelector("img")!.dispatchEvent(new Event("error"));
    expect(frame.querySelector("img")).toBeNull();
    expect(frame.classList.contains("cm-live-image")).toBe(true);
    expect(frame.getAttribute("aria-label")).toBe("Image unavailable: cat");
    expect(frame.textContent).toBe("cat");
  });

  it("makes no request for an unresolved image", () => {
    const frame = dom(new ImagePreviewWidget(null, "", "img/cat.png"));
    expect(frame.querySelector("img")).toBeNull();
    expect(frame.textContent).toBe("img/cat.png");
  });
});
