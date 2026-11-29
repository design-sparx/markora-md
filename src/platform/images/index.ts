import { detectPlatform } from "../runtime";
import { desktopImageAdapter } from "./desktop";
import { webImageAdapter } from "./web";

export * from "./types";

export function getImageAdapter() {
  return detectPlatform() === "desktop" ? desktopImageAdapter : webImageAdapter;
}
