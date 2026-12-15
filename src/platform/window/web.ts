import type { WindowAdapter } from "./types";

// The browser owns the window, so there is nothing to control and no title bar to draw.
export const webWindowAdapter: WindowAdapter = {
  hasCustomTitleBar: false,
  async minimize() {},
  async toggleMaximize() {},
  async close() {},
  // The browser guards its own tab with beforeunload, and the workspace is persisted, so nothing to intercept.
  async onCloseRequested() {
    return () => {};
  },
  async destroy() {},
  async isMaximized() {
    return false;
  },
  async showSnapLayouts() {},
  async onResized() {
    return () => {};
  },

  async openWindow(url) {
    window.open(url, "_blank");
  },
};
