export interface ImageAdapter {
  /**
   * The URL the app can load for an absolute file path on disk, or null when local files can't be
   * shown (the browser build has no access to the folder a document lives in).
   */
  localFileUrl(path: string): string | null;
}
