import { useCallback, useEffect, useRef, useState } from "react";
import { useDocumentStore } from "../../store/document";
import { useSettingsStore } from "../../features/settings/settings-store";
import { getWindowAdapter } from "../../platform/window";

export type PendingCloseRequest =
  | { type: "single"; documentId: string }
  | { type: "all" }
  | { type: "window" }
  | { type: "replace" }
  | null;

interface CloseConfirmationOptions {
  /** Saves every tab with unsaved edits. Resolves false if any is still unsaved afterwards. */
  saveAll: () => Promise<boolean>;
}

/**
 * Closing tabs, or the whole window, with unsaved edits asks first (when the setting is on).
 * Components call `requestClose*`; the dialog reads `pendingCloseRequest` and calls
 * `confirmPendingClose` (discard), `saveAndClose` (window and replace) or `cancelPendingClose`.
 */
export function useCloseConfirmation({ saveAll }: CloseConfirmationOptions) {
  const [pendingCloseRequest, setPendingCloseRequest] = useState<PendingCloseRequest>(null);
  const closeDocument = useDocumentStore((state) => state.closeDocument);
  const closeAllDocuments = useDocumentStore((state) => state.closeAllDocuments);

  const requestCloseTab = useCallback(
    (documentId: string) => {
      const { activeDocumentId, isDirty, openDocuments } = useDocumentStore.getState();
      const confirmOnUnsavedClose = useSettingsStore.getState().settings.files.confirmOnUnsavedClose;
      const targetDocument = openDocuments.find((document) => document.id === documentId);
      if (!targetDocument) return;

      const shouldConfirm = documentId === activeDocumentId ? isDirty : targetDocument.isDirty;
      if (shouldConfirm && confirmOnUnsavedClose) {
        setPendingCloseRequest({ type: "single", documentId });
        return;
      }

      closeDocument(documentId);
    },
    [closeDocument],
  );

  const requestCloseAllTabs = useCallback(() => {
    const { openDocuments } = useDocumentStore.getState();
    if (openDocuments.length === 0) {
      return;
    }

    const confirmOnUnsavedClose = useSettingsStore.getState().settings.files.confirmOnUnsavedClose;
    const hasDirtyDocuments = openDocuments.some((document) => document.isDirty);

    if (hasDirtyDocuments && confirmOnUnsavedClose) {
      setPendingCloseRequest({ type: "all" });
      return;
    }

    closeAllDocuments();
  }, [closeAllDocuments]);

  // What to do once the user has answered the "replace" prompt. Held in a ref: it is a callback, not render state.
  const pendingReplaceRef = useRef<(() => void | Promise<void>) | null>(null);

  /**
   * Runs `action` (an open or new that replaces the current document) in single-document mode, after the
   * usual Save / Discard / Cancel prompt if the document has unsaved edits. Cancel drops `action` untouched.
   * Outside the mode, or with nothing unsaved, it runs straight away.
   */
  const requestReplace = useCallback((action: () => void | Promise<void>) => {
    const { settings } = useSettingsStore.getState();
    const { isDirty, openDocuments } = useDocumentStore.getState();
    if (
      settings.appearance.singleDocumentMode &&
      openDocuments.length > 0 &&
      isDirty &&
      settings.files.confirmOnUnsavedClose
    ) {
      pendingReplaceRef.current = action;
      setPendingCloseRequest({ type: "replace" });
      return;
    }

    void action();
  }, []);

  const requestCloseCurrentTab = useCallback(() => {
    requestCloseTab(useDocumentStore.getState().activeDocumentId);
  }, [requestCloseTab]);

  // The window's own close (caption button, Alt+F4, the OS) bypasses the tab handlers above, so hold
  // it here and let the dialog decide. The listener reads the stores, so it is registered once.
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let disposed = false;

    void getWindowAdapter()
      .onCloseRequested((event) => {
        const hasDirtyDocuments = useDocumentStore.getState().openDocuments.some((document) => document.isDirty);
        if (!hasDirtyDocuments || !useSettingsStore.getState().settings.files.confirmOnUnsavedClose) return;

        event.preventDefault();
        setPendingCloseRequest({ type: "window" });
      })
      .then((stop) => {
        if (disposed) stop();
        else unlisten = stop;
      })
      .catch((error) => console.error("close guard failed:", error));

    return () => {
      disposed = true;
      unlisten?.();
    };
  }, []);

  const cancelPendingClose = useCallback(() => {
    pendingReplaceRef.current = null;
    setPendingCloseRequest(null);
  }, []);

  const confirmPendingClose = useCallback(() => {
    if (!pendingCloseRequest) {
      return;
    }

    if (pendingCloseRequest.type === "replace") {
      const action = pendingReplaceRef.current;
      pendingReplaceRef.current = null;
      setPendingCloseRequest(null);
      void action?.();
      return;
    }

    if (pendingCloseRequest.type === "window") {
      void getWindowAdapter().destroy();
    } else if (pendingCloseRequest.type === "all") {
      closeAllDocuments();
    } else {
      closeDocument(pendingCloseRequest.documentId);
    }

    setPendingCloseRequest(null);
  }, [closeAllDocuments, closeDocument, pendingCloseRequest]);

  const saveAndClose = useCallback(async () => {
    // Drop the dialog first: saving a tab with no file opens a native Save As dialog of its own.
    const replacing = pendingCloseRequest?.type === "replace";
    const action = pendingReplaceRef.current;
    pendingReplaceRef.current = null;
    setPendingCloseRequest(null);
    if (!(await saveAll())) return;

    if (replacing) await action?.();
    else await getWindowAdapter().destroy();
  }, [pendingCloseRequest, saveAll]);

  return {
    pendingCloseRequest,
    requestCloseTab,
    requestCloseAllTabs,
    requestCloseCurrentTab,
    requestReplace,
    cancelPendingClose,
    confirmPendingClose,
    saveAndClose,
  };
}
