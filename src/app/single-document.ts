import { useDocumentStore } from "../store/document";
import { useSettingsStore } from "../features/settings/settings-store";

/**
 * The one-document rule, shared by every way of opening a document (Open, New, external open, recents).
 * Run the call that adds the document inside this: in single-document mode the document that was active
 * beforehand is closed once the new one is in, so there is never a moment with none and never more than one.
 * With the mode off it just runs `open`. The unsaved-changes prompt is separate: ask first with
 * `requestReplace` (useCloseConfirmation), then run the open inside this.
 */
export function replacingCurrentDocument(open: () => void): void {
  if (!useSettingsStore.getState().settings.appearance.singleDocumentMode) {
    open();
    return;
  }

  const previousId = useDocumentStore.getState().activeDocumentId;
  open();

  // Opening a file that is already the current document leaves it active: nothing to replace.
  const { activeDocumentId, closeDocument } = useDocumentStore.getState();
  if (previousId && activeDocumentId !== previousId) closeDocument(previousId);
}
