import type { SyntaxNodeRef } from "@lezer/common";
import type { LiveHandlers } from "./live-decorations";
import { type ImageSource, resolveImageSource } from "./image-source";
import { ImagePreviewWidget } from "./image-preview";
import { decodeLinkDestination } from "./inline-handlers";

export type ResolveImage = (src: string) => ImageSource;

/** Without a document or platform to resolve against, only absolute http(s) and data images load. */
const resolveRemoteOnly: ResolveImage = (src) => resolveImageSource(src, { documentPath: null, localFileUrl: () => null });

/** `![alt](src)` becomes a picture on lines the caret is not on. Anything we won't load stays as text. */
export function imageHandlers(resolve: ResolveImage = resolveRemoteOnly): LiveHandlers {
  return {
    Image(node: SyntaxNodeRef, context) {
      // A replaced range can't span lines, so an image broken across lines stays as text.
      const { doc } = context.state;
      if (doc.lineAt(node.from).number !== doc.lineAt(node.to).number) return;
      const marks = node.node.getChildren("LinkMark");
      const url = node.node.getChild("URL");
      // Reference images (`![alt][ref]`) have no source in place.
      if (marks.length < 4 || !url) return;

      const src = decodeLinkDestination(context.state.sliceDoc(url.from, url.to));
      const source = resolve(src);
      if (source.kind === "unsafe") return;
      const alt = context.state.sliceDoc(marks[0].to, marks[1].from);
      context.replace(node.from, node.to, new ImagePreviewWidget(source.kind === "load" ? source.url : null, alt, src));
      // The alt text is not markdown to render.
      return false;
    },
  };
}
