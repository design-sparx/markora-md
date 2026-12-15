import { toast } from "sonner";
import { getWindowAdapter } from "@/platform/window";
import { useDocumentStore } from "../store/document";
import { useSettingsStore } from "../features/settings/settings-store";

/**
 * The one-document rule, shared by every way of opening a document (Open, New, external open, recents).
 * Run the call that adds or shows the document inside this: in single-document mode the document that was
 * active beforehand is closed once the new one is in, so there is never a moment with none and never more
 * than one. That includes a recent from another project, which switches project: the old one is closed
 * there, so it is not left behind unseen. With the mode off it just runs `open`. The unsaved-changes prompt
 * is separate: ask first with `requestReplace` (useCloseConfirmation), then run the open inside this.
 */
export function replacingCurrentDocument(open: () => void): void {
  if (!useSettingsStore.getState().settings.appearance.singleDocumentMode) {
    open();
    return;
  }

  const { activeDocumentId: previousId, activeProjectId: previousProjectId } = useDocumentStore.getState();
  open();

  // Opening a file that is already the current document leaves it active: nothing to replace.
  const { activeDocumentId, activeProjectId, closeDocument, selectProject } = useDocumentStore.getState();
  if (!previousId || activeDocumentId === previousId) return;

  if (activeProjectId === previousProjectId) {
    closeDocument(previousId);
    return;
  }
  // closeDocument works on the active project, so go back to the old one for it and return.
  selectProject(previousProjectId);
  closeDocument(previousId);
  selectProject(activeProjectId);
}

/**
 * Opens a document in its own window instead of as a tab in the current one.
 * Used when single-document mode is on: each document gets a separate window.
 * `filePath` is passed as a URL query parameter so the new window can read and open it.
 * Pass `null` for an untitled document.
 */
export async function openDocumentInNewWindow(filePath: string | null): Promise<void> {
  const adapter = getWindowAdapter();
  const url = filePath ? `/?file=${encodeURIComponent(filePath)}` : "/";
  await adapter.openWindow(url);
}

/**
 * Several files arrived but only one document fits: take the first and leave the rest.
 * Call `announceSkipped` once the first is open, so the toast never claims a file that failed to open.
 */
export function takeFirstOnly<T>(items: T[], nameOf: (item: T) => string) {
  const [first, ...skipped] = items;
  const announceSkipped = () => {
    if (skipped.length === 0) return;
    toast(
      `Single-document mode: opened ${nameOf(first)}, skipped ${skipped.length} other${skipped.length === 1 ? "" : "s"}`,
    );
  };
  return { first, announceSkipped };
}
