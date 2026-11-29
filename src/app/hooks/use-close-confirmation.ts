import { useCallback, useEffect, useState } from "react";
import { useDocumentStore } from "../../store/document";
import { useSettingsStore } from "../../features/settings/settings-store";
import { getWindowAdapter } from "../../platform/window";

type Continuation = () => void | Promise<void>;

/**
 * Document actions (save, close) work on the active project, so run `run` with `projectId` active and put the
 * previously active project back afterwards. Its own active document is kept by the project, so it returns too.
 */
async function inProject<T>(projectId: string, run: () => T | Promise<T>): Promise<T> {
  const { activeProjectId, selectProject } = useDocumentStore.getState();
  if (projectId === activeProjectId) return run();

  selectProject(projectId);
  try {
    return await run();
  } finally {
    selectProject(activeProjectId);
  }
}

/**
 * Every open document in the workspace except the active one, as project and document ids. The active
 * project is read from the flat view (`openDocuments`), which is always current; the others from `projects`.
 */
function otherDocuments() {
  const { activeDocumentId, activeProjectId, openDocuments, projects } = useDocumentStore.getState();
  return [
    ...openDocuments.map((document) => ({ projectId: activeProjectId, id: document.id })),
    ...projects
      .filter((project) => project.id !== activeProjectId)
      .flatMap((project) => project.documents.map((document) => ({ projectId: project.id, id: document.id }))),
  ].filter(({ id }) => id !== activeDocumentId);
}

/** The document as the store holds it now: a tab of the active project, or one inside another project. */
function findDocument(projectId: string, documentId: string) {
  const { activeProjectId, openDocuments, projects } = useDocumentStore.getState();
  const documents =
    projectId === activeProjectId ? openDocuments : projects.find((project) => project.id === projectId)?.documents;
  return documents?.find((document) => document.id === documentId);
}

/**
 * What the dialog is asking. Requests that carry a follow-up (replace, others, otherUnsaved) hold it here,
 * so the one pending request is the whole state of the prompt: nothing is kept in refs beside it.
 */
export type PendingCloseRequest =
  | { type: "single"; documentId: string }
  | { type: "all" }
  | { type: "window" }
  /** Single-document mode: `action` opens or creates the document that replaces the current one. */
  | { type: "replace"; action: Continuation }
  /** Asks before single-document mode closes every document but the active one; `onEnabled` turns it on afterwards. */
  | { type: "others"; count: number; onEnabled: () => void }
  /**
   * One of those other documents has unsaved edits. Offers Save as well as Discard; `answer` resolves true once
   * the document is closed (saved or discarded) and false when the user cancels or saving did not complete.
   */
  | { type: "otherUnsaved"; projectId: string; documentId: string; answer: (closed: boolean) => void }
  | null;

interface CloseConfirmationOptions {
  /** Saves every tab with unsaved edits. Resolves false if any is still unsaved afterwards. */
  saveAll: () => Promise<boolean>;
  /** Saves one document, whichever is active. Resolves false if it is still unsaved afterwards. */
  saveDocumentById: (documentId: string) => Promise<boolean>;
}

/**
 * Closing tabs, or the whole window, with unsaved edits asks first (when the setting is on).
 * Components call `requestClose*`; the dialog reads `pendingCloseRequest` and calls
 * `confirmPendingClose` (discard), `saveAndClose` (window, replace and other documents) or `cancelPendingClose`.
 */
export function useCloseConfirmation({ saveAll, saveDocumentById }: CloseConfirmationOptions) {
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
      setPendingCloseRequest({ type: "replace", action });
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
    if (pendingCloseRequest?.type === "otherUnsaved") pendingCloseRequest.answer(false);
    setPendingCloseRequest(null);
  }, [pendingCloseRequest]);

  /**
   * Closes every document in the workspace but the active one, asking about each with unsaved edits in turn.
   * Resolves false at the first cancel, leaving the rest open.
   */
  const closeOtherDocuments = useCallback(async (): Promise<boolean> => {
    const confirmOnUnsavedClose = useSettingsStore.getState().settings.files.confirmOnUnsavedClose;

    for (const { projectId, id } of otherDocuments()) {
      const target = findDocument(projectId, id);
      if (!target) continue;

      if (target.isDirty && confirmOnUnsavedClose) {
        const closed = await new Promise<boolean>((answer) => {
          setPendingCloseRequest({ type: "otherUnsaved", projectId, documentId: id, answer });
        });
        if (!closed) return false;
      } else {
        await inProject(projectId, () => closeDocument(id));
      }
    }
    return true;
  }, [closeDocument]);

  /** Runs `onEnabled` once no other document is left, straight away when there is nothing to close. */
  const requestCloseOtherDocuments = useCallback((onEnabled: () => void) => {
    const others = otherDocuments().length;
    if (others < 1) {
      onEnabled();
      return;
    }
    setPendingCloseRequest({ type: "others", count: others, onEnabled });
  }, []);

  const confirmPendingClose = useCallback(() => {
    if (!pendingCloseRequest) {
      return;
    }

    setPendingCloseRequest(null);
    switch (pendingCloseRequest.type) {
      case "replace":
        void pendingCloseRequest.action();
        break;
      case "others": {
        const { onEnabled } = pendingCloseRequest;
        void closeOtherDocuments().then((done) => {
          if (done) onEnabled();
        });
        break;
      }
      case "otherUnsaved":
        void inProject(pendingCloseRequest.projectId, () => closeDocument(pendingCloseRequest.documentId)).then(() =>
          pendingCloseRequest.answer(true),
        );
        break;
      case "window":
        void getWindowAdapter().destroy();
        break;
      case "all":
        closeAllDocuments();
        break;
      case "single":
        closeDocument(pendingCloseRequest.documentId);
        break;
    }
  }, [closeAllDocuments, closeDocument, closeOtherDocuments, pendingCloseRequest]);

  const saveAndClose = useCallback(async () => {
    const request = pendingCloseRequest;
    // Drop the dialog first: saving a tab with no file opens a native Save As dialog of its own.
    setPendingCloseRequest(null);

    if (request?.type === "otherUnsaved") {
      const saved = await inProject(request.projectId, async () => {
        const done = await saveDocumentById(request.documentId);
        if (done) closeDocument(request.documentId);
        return done;
      });
      request.answer(saved);
      return;
    }

    if (!(await saveAll())) return;

    if (request?.type === "replace") await request.action();
    else await getWindowAdapter().destroy();
  }, [closeDocument, pendingCloseRequest, saveAll, saveDocumentById]);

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
