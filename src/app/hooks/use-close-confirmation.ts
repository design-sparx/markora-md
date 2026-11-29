import { useCallback, useEffect, useRef, useState } from "react";
import { useDocumentStore } from "../../store/document";
import { useSettingsStore } from "../../features/settings/settings-store";
import { getWindowAdapter } from "../../platform/window";

export type PendingCloseRequest =
  | { type: "single"; documentId: string }
  | { type: "all" }
  | { type: "window" }
  | { type: "replace" }
  /** Asks before single-document mode closes every document but the active one. */
  | { type: "others"; count: number }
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
  // While closing the other documents one by one, resolves with whether the pending prompt was confirmed.
  const answerRef = useRef<((confirmed: boolean) => void) | null>(null);
  const onEnabledRef = useRef<(() => void) | null>(null);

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
    onEnabledRef.current = null;
    answerRef.current?.(false);
    answerRef.current = null;
  }, []);

  /**
   * Closes every document but the active one, asking about each with unsaved edits in turn.
   * Resolves false at the first cancel, leaving the rest open.
   */
  const closeOtherDocuments = useCallback(async (): Promise<boolean> => {
    const { activeDocumentId, openDocuments } = useDocumentStore.getState();
    const confirmOnUnsavedClose = useSettingsStore.getState().settings.files.confirmOnUnsavedClose;

    for (const { id } of openDocuments.filter((document) => document.id !== activeDocumentId)) {
      const target = useDocumentStore.getState().openDocuments.find((document) => document.id === id);
      if (!target) continue;

      if (target.isDirty && confirmOnUnsavedClose) {
        const confirmed = await new Promise<boolean>((resolve) => {
          answerRef.current = resolve;
          setPendingCloseRequest({ type: "single", documentId: id });
        });
        if (!confirmed) return false;
      } else {
        closeDocument(id);
      }
    }
    return true;
  }, [closeDocument]);

  /** Runs `onEnabled` once no other document is left, straight away when there is nothing to close. */
  const requestCloseOtherDocuments = useCallback((onEnabled: () => void) => {
    const others = useDocumentStore.getState().openDocuments.length - 1;
    if (others < 1) {
      onEnabled();
      return;
    }
    onEnabledRef.current = onEnabled;
    setPendingCloseRequest({ type: "others", count: others });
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

    if (pendingCloseRequest.type === "others") {
      const onEnabled = onEnabledRef.current;
      onEnabledRef.current = null;
      setPendingCloseRequest(null);
      void closeOtherDocuments().then((done) => {
        if (done) onEnabled?.();
      });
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
    answerRef.current?.(true);
    answerRef.current = null;
  }, [closeAllDocuments, closeDocument, closeOtherDocuments, pendingCloseRequest]);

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
    requestCloseOtherDocuments,
    cancelPendingClose,
    confirmPendingClose,
    saveAndClose,
  };
}
