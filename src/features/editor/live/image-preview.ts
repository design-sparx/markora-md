import { WidgetType } from "@codemirror/view";

/**
 * The picture drawn in place of `![alt](src)` on lines the caret is not on. The frame has a fixed
 * size, so the line is the same height before, after and if the image fails to load: nothing below
 * it moves. The syntax stays in the document; the `<img>` carries the alt text for screen readers,
 * and a click puts the caret on the line, which reveals the markdown.
 */
export class ImagePreviewWidget extends WidgetType {
  /** `url` is null for an image we can't resolve; it's drawn as missing without any request. */
  constructor(
    readonly url: string | null,
    readonly alt: string,
    readonly src: string,
  ) {
    super();
  }

  eq(other: ImagePreviewWidget) {
    return other.url === this.url && other.alt === this.alt && other.src === this.src;
  }

  get estimatedHeight() {
    return FRAME_HEIGHT_PX;
  }

  toDOM() {
    const frame = document.createElement("span");
    frame.className = "cm-live-image";
    if (this.url === null) return showMissing(frame, this);

    const image = document.createElement("img");
    image.alt = this.alt;
    image.decoding = "async";
    image.draggable = false;
    image.addEventListener("load", () => frame.classList.add("cm-live-image-loaded"), { once: true });
    image.addEventListener("error", () => showMissing(frame, this), { once: true });
    image.src = this.url;
    frame.append(image);
    return frame;
  }

  // Let the editor handle clicks, so clicking the picture edits its markdown.
  ignoreEvent() {
    return false;
  }
}

export const FRAME_HEIGHT_PX = 192;

function showMissing(frame: HTMLElement, widget: ImagePreviewWidget) {
  const label = widget.alt || widget.src || "image";
  frame.classList.add("cm-live-image-missing");
  frame.classList.remove("cm-live-image-loaded");
  frame.setAttribute("role", "img");
  frame.setAttribute("aria-label", `Image unavailable: ${label}`);
  frame.title = widget.src;
  frame.replaceChildren(document.createTextNode(label));
  return frame;
}
