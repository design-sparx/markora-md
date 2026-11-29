import { convertFileSrc } from "@tauri-apps/api/core";
import type { ImageAdapter } from "./types";

// The same URL the Rust renderer builds for the preview (see `asset_url` in commands/markdown.rs).
export const desktopImageAdapter: ImageAdapter = {
  localFileUrl: (path) => convertFileSrc(path),
};
