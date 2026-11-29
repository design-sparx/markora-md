/*
 * Decides what Live mode may load for `![alt](src)`. It follows the preview pane: a plain relative
 * path resolves against the document's folder (on desktop, through the asset protocol, the same URL
 * the Rust renderer builds in `resolve_image_url`); http(s) and image data URLs load as written;
 * everything else is never requested.
 */

export type ImageSource =
  /** Safe to put in an `<img>`. */
  | { kind: "load"; url: string }
  /** A plain image link we can't resolve here (no saved file, or the browser build). Shown as missing, never fetched. */
  | { kind: "unavailable" }
  /** An unsafe scheme or an absolute path. Left as text. */
  | { kind: "unsafe" };

export interface ImageSourceEnv {
  /** Path of the open document, or null when it hasn't been saved. */
  documentPath: string | null;
  /** The loadable URL for an absolute path on disk, or null when local files can't be shown. */
  localFileUrl(path: string): string | null;
}

const REMOTE = /^https?:\/\//i;
const IMAGE_DATA = /^data:image\//i;
/** Splits on either kind of separator. */
const segments = (path: string) => path.split("\\").join("/").split("/");

export function resolveImageSource(src: string, env: ImageSourceEnv): ImageSource {
  if (REMOTE.test(src) || IMAGE_DATA.test(src)) return { kind: "load", url: src };
  if (!src) return { kind: "unavailable" };
  // Same test as the Rust renderer: a scheme (`javascript:`, `C:\`), a rooted or `//host` path, or a bare fragment.
  if (src.includes(":") || src.startsWith("/") || src.startsWith("\\") || src.startsWith("#")) return { kind: "unsafe" };

  const folder = documentFolder(env.documentPath);
  const url = folder === null ? null : env.localFileUrl(joinPath(folder, src.split(/[?#]/)[0]));
  return url === null ? { kind: "unavailable" } : { kind: "load", url };
}

function documentFolder(documentPath: string | null): string | null {
  if (!documentPath) return null;
  const cut = Math.max(documentPath.lastIndexOf("/"), documentPath.lastIndexOf("\\"));
  return cut < 0 ? null : documentPath.slice(0, cut);
}

/** Joins and tidies `.` and `..` lexically (no disk access), keeping the document path's own separator. */
function joinPath(folder: string, relative: string): string {
  const separator = folder.includes("\\") ? "\\" : "/";
  const rooted = folder.startsWith("/");
  const parts = segments(folder).filter(Boolean);
  // A Windows drive (`C:`) is the root and can't be climbed above.
  const floor = /^[a-z]:$/i.test(parts[0] ?? "") ? 1 : 0;
  for (const segment of segments(relative)) {
    if (segment === "" || segment === ".") continue;
    if (segment === "..") {
      if (parts.length > floor) parts.pop();
    } else parts.push(segment);
  }
  return (rooted ? separator : "") + parts.join(separator);
}
