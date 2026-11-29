import { useEffect, useRef, useState } from "react";
import { loadSession, saveSession } from "../../features/session/session-storage";
import { useSettingsStore } from "../../features/settings/settings-store";
import type { FileAdapter } from "../../platform/files/types";
import { useDocumentStore } from "../../store/document";

type DocumentState = ReturnType<typeof useDocumentStore.getState>;

// A string, so it can be compared cheaply and only changes when the set of open files or
// the active file changes, not on every keystroke.
const describeSession = (state: DocumentState) =>
  JSON.stringify({
    openPaths: state.openDocuments.flatMap((document) => (document.filePath ? [document.filePath] : [])),
    activePath: state.filePath,
  });

/**
 * Desktop only. With "Restore previous session" on, reopens the files that were open last
 * time (and re-selects the active one), and keeps the saved list up to date as tabs change.
 *
 * In single-document mode only the active file is reopened, and the saved session is left
 * as it was until the open document changes, so turning the mode off restores every tab.
 *
 * On web the workspace itself is stored in the browser, so there is nothing to reopen.
 *
 * Returns whether restoring has finished (always true on web).
 */
export function useSessionRestore(fileAdapter: FileAdapter, isDesktop: boolean) {
  const settingsLoaded = useSettingsStore((state) => state.isHydrated);
  const restoreEnabled = useSettingsStore((state) => state.settings.files.restorePreviousSession);
  const openDocument = useDocumentStore((state) => state.openDocument);
  const selectDocument = useDocumentStore((state) => state.selectDocument);
  // Saving is held back until restoring has finished: the app starts with no tabs, and
  // saving that would overwrite the session before it could be read.
  const [restoreFinished, setRestoreFinished] = useState(!isDesktop);
  const attempted = useRef(false);
  // The workspace as restore left it in single-document mode; saving it would shrink the
  // saved session to one file, so saving waits until the workspace moves on from it.
  const restoredSession = useRef<string | null>(null);

  const currentSession = useDocumentStore(describeSession);

  useEffect(() => {
    // Wait for the settings to load; until then we don't know whether restore is on.
    if (!isDesktop || !settingsLoaded || attempted.current) return;
    attempted.current = true;

    if (!restoreEnabled) {
      setRestoreFinished(true);
      return;
    }

    void (async () => {
      const { openPaths, activePath } = loadSession();
      const singleDocument = useSettingsStore.getState().settings.appearance.singleDocumentMode;
      // No fallback to another file when the active one is unreadable: the normal empty state.
      const pathsToOpen = singleDocument ? (activePath ? [activePath] : []) : openPaths;

      for (const path of pathsToOpen) {
        try {
          const content = await fileAdapter.readFile(path);
          openDocument({ content, filePath: path, isDirty: false });
        } catch (error) {
          // Moved, deleted or no longer permitted: skip it rather than block the launch.
          console.warn(`could not restore ${path}:`, error);
        }
      }

      if (activePath) {
        const { openDocuments } = useDocumentStore.getState();
        const active = openDocuments.find((document) => document.filePath === activePath);
        if (active) selectDocument(active.id);
      }

      if (singleDocument) restoredSession.current = describeSession(useDocumentStore.getState());
      setRestoreFinished(true);
    })();
  }, [fileAdapter, isDesktop, openDocument, restoreEnabled, selectDocument, settingsLoaded]);

  useEffect(() => {
    if (!isDesktop || !restoreFinished || !restoreEnabled) return;

    if (restoredSession.current !== null) {
      if (currentSession === restoredSession.current) return;
      restoredSession.current = null;
    }

    saveSession(JSON.parse(currentSession));
  }, [currentSession, isDesktop, restoreEnabled, restoreFinished]);

  return restoreFinished;
}
