import { useCallback, useState } from "react";
import { toast } from "sonner";
import { getDocumentExportName } from "../../features/document/document-names";
import type { FileAdapter } from "../../platform/files/types";
import { useSettingsStore } from "../../features/settings/settings-store";
import { useDocumentStore } from "../../store/document";
import { openDocumentInNewWindow, replacingCurrentDocument, takeFirstOnly } from "../single-document";

/**
 * Open, save, save-as and import for the active document, routed through the
 * platform file adapter. Failures surface as a dismissible `fileError`.
 */
export function useFileOperations(fileAdapter: FileAdapter) {
  const [fileError, setFileError] = useState<string | null>(null);
  const openDocument = useDocumentStore((state) => state.openDocument);
  const importProject = useDocumentStore((state) => state.importProject);
  const setFilePath = useDocumentStore((state) => state.setFilePath);
  const markClean = useDocumentStore((state) => state.markClean);

  const clearFileError = useCallback(() => setFileError(null), []);

  const handleImportFiles = useCallback(async () => {
    if (!fileAdapter.importFiles) {
      return;
    }

    try {
      const files = await fileAdapter.importFiles();
      if (!files || files.length === 0) {
        return;
      }

      // One document at a time: take the first file and say how many were left.
      if (useSettingsStore.getState().settings.appearance.singleDocumentMode) {
        const { first, announceSkipped } = takeFirstOnly(files, (file) => file.name);
        void openDocumentInNewWindow(first.path);
        announceSkipped();
        return;
      }

      importProject({
        name: files.length === 1 ? files[0].name : "Imported files",
        documents: files.map((file) => ({
          content: file.content,
          filePath: file.path,
          isDirty: false,
          handle: file.handle,
        })),
      });
    } catch (error) {
      setFileError("Failed to import files. Please try again.");
      console.error("import files failed:", error);
    }
  }, [fileAdapter, importProject, openDocument]);

  const exportCurrentDocument = useCallback(async () => {
    if (!fileAdapter.exportFile) {
      return null;
    }

    const { activeDocumentId, content, filePath, openDocuments } = useDocumentStore.getState();
    if (!activeDocumentId) {
      return null;
    }

    const activeDocument = openDocuments.find((document) => document.id === activeDocumentId);
    const exportName = getDocumentExportName(activeDocument?.filePath ?? filePath, content);

    await fileAdapter.exportFile(exportName, content);
    markClean();
    return exportName;
  }, [fileAdapter, markClean]);

  const handleOpen = useCallback(async () => {
    if (fileAdapter.supportsFileImport() && fileAdapter.importFiles) {
      await handleImportFiles();
      return;
    }

    try {
      const selected = await fileAdapter.pickOpenPath();
      if (selected) {
        if (useSettingsStore.getState().settings.appearance.singleDocumentMode) {
          // Each document gets its own window; the new window reads the file itself.
          void openDocumentInNewWindow(selected);
        } else {
          const text = await fileAdapter.readFile(selected);
          replacingCurrentDocument(() => openDocument({ content: text, filePath: selected, isDirty: false }));
        }
      }
    } catch (error) {
      setFileError("Failed to open file. Please try again.");
      console.error("open file failed:", error);
    }
  }, [fileAdapter, handleImportFiles, openDocument]);

  /** Resolves true only when the document ended up saved; a cancelled dialog or a failed write is false. */
  const handleSaveAs = useCallback(async (): Promise<boolean> => {
    const { activeDocumentId, content, filePath } = useDocumentStore.getState();
    if (!activeDocumentId) return true;

    try {
      if (fileAdapter.supportsFileExport() && fileAdapter.exportFile) {
        const exportName = await exportCurrentDocument();
        if (exportName) toast.success(`Downloaded ${exportName}`);
        return true;
      }

      // Only a new document starts in the default save folder; one that already has a file is left to the OS.
      const defaultFolder = useSettingsStore.getState().settings.files.defaultSaveFolder;
      const savePath = await fileAdapter.pickSavePath("untitled.md", {
        folder: filePath ? undefined : defaultFolder || undefined,
      });
      if (savePath) {
        await fileAdapter.writeFile(savePath, content);
        setFilePath(savePath);
        markClean();
        toast.success(`Saved ${getDocumentExportName(savePath, content)}`);
        return true;
      }
      return false;
    } catch (error) {
      setFileError("Failed to save file. Please try again.");
      console.error("save file failed:", error);
      return false;
    }
  }, [exportCurrentDocument, fileAdapter, markClean, setFilePath]);

  const saveDocument = useCallback(async (announce: boolean): Promise<boolean> => {
    const { activeDocumentId, filePath, content, openDocuments } = useDocumentStore.getState();
    if (!activeDocumentId) return true;

    try {
      const activeDocument = openDocuments.find((document) => document.id === activeDocumentId);

      if (activeDocument?.handle && fileAdapter.writeWorkspaceFile) {
        await fileAdapter.writeWorkspaceFile(activeDocument.handle, content);
        markClean();
        if (announce) toast.success(`Saved ${getDocumentExportName(activeDocument.filePath, content)}`);
        return true;
      }

      if (fileAdapter.supportsFileExport() && fileAdapter.exportFile) {
        const exportName = await exportCurrentDocument();
        if (announce && exportName) toast.success(`Downloaded ${exportName}`);
        return true;
      }

      if (filePath) {
        await fileAdapter.writeFile(filePath, content);
        markClean();
        if (announce) toast.success(`Saved ${getDocumentExportName(filePath, content)}`);
        return true;
      }
      return await handleSaveAs();
    } catch (error) {
      setFileError("Failed to save file. Please try again.");
      console.error("save file failed:", error);
      return false;
    }
  }, [exportCurrentDocument, fileAdapter, handleSaveAs, markClean]);

  /**
   * Saves every tab with unsaved edits, one at a time (a tab with no file asks where to save it).
   * Stops and resolves false at the first one that is cancelled or fails, so a caller about to
   * close the app knows something is still unsaved.
   */
  const saveAllDirty = useCallback(async (): Promise<boolean> => {
    const dirtyIds = useDocumentStore
      .getState()
      .openDocuments.filter((document) => document.isDirty)
      .map((document) => document.id);

    for (const id of dirtyIds) {
      // Saving works on the active document, so bring each one forward in turn.
      useDocumentStore.getState().selectDocument(id);
      if (!(await saveDocument(false))) return false;
    }
    return true;
  }, [saveDocument]);

  /**
   * Saves one document that need not be the active one, then hands the focus back. Saving works on the
   * active document, so it is brought forward for the write. Resolves false if it is still unsaved.
   */
  const saveDocumentById = useCallback(
    async (documentId: string): Promise<boolean> => {
      const previousId = useDocumentStore.getState().activeDocumentId;
      useDocumentStore.getState().selectDocument(documentId);
      const saved = await saveDocument(false);
      if (previousId !== documentId) useDocumentStore.getState().selectDocument(previousId);
      return saved;
    },
    [saveDocument],
  );

  /** Explicit save (menu, shortcut): confirms with a toast. */
  const handleSave = useCallback(() => saveDocument(true), [saveDocument]);
  /** Background save: same write, no toast, so typing is never interrupted. */
  const handleAutosave = useCallback(() => saveDocument(false), [saveDocument]);

  /**
   * True when `handleSave` would write the active document straight to its file, with no
   * dialog or download. Autosave only runs in that case. Mirrors handleSave's branches.
   */
  const canSaveInPlace = useCallback(() => {
    const { activeDocumentId, filePath, openDocuments } = useDocumentStore.getState();
    const activeDocument = openDocuments.find((document) => document.id === activeDocumentId);
    if (!activeDocument) return false;

    if (activeDocument.handle && fileAdapter.writeWorkspaceFile) return true;
    if (fileAdapter.supportsFileExport() && fileAdapter.exportFile) return false;
    return Boolean(filePath);
  }, [fileAdapter]);

  return {
    fileError,
    clearFileError,
    handleOpen,
    handleSave,
    handleAutosave,
    handleSaveAs,
    saveAllDirty,
    saveDocumentById,
    canSaveInPlace,
  };
}
