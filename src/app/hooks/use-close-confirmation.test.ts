import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useCloseConfirmation } from "./use-close-confirmation";
import { useDocumentStore } from "../../store/document";
import { createDefaultSettings } from "../../features/settings/settings-schema";
import { useSettingsStore } from "../../features/settings/settings-store";
import type { CloseRequestedEvent } from "../../platform/window";

const { adapter, requestClose } = vi.hoisted(() => {
  const handlers: Array<(event: { preventDefault(): void }) => void> = [];
  return {
    adapter: {
      onCloseRequested: vi.fn(async (handler: (event: { preventDefault(): void }) => void) => {
        handlers.push(handler);
        return () => {};
      }),
      destroy: vi.fn(async () => {}),
    },
    // Mimics Tauri: the window only goes away if no listener vetoed the request.
    requestClose: () => {
      const event = { preventDefault: vi.fn() };
      handlers.forEach((handler) => handler(event as CloseRequestedEvent));
      return event;
    },
  };
});

vi.mock("../../platform/window", () => ({ getWindowAdapter: () => adapter }));

function seed(dirty: boolean[]) {
  const documents = dirty.map((isDirty, index) => ({
    id: `doc-${index}`,
    content: "# A",
    filePath: `/notes/${index}.md`,
    isDirty,
  }));
  useDocumentStore.setState({
    projects: [{ id: "p", name: "P", documents, activeDocumentId: "doc-0" }],
    activeProjectId: "p",
    openDocuments: documents,
    activeDocumentId: "doc-0",
    content: "# A",
    filePath: "/notes/0.md",
    isDirty: dirty[0] ?? false,
    recentDocuments: [],
  });
}

function setConfirm(confirmOnUnsavedClose: boolean) {
  const settings = createDefaultSettings();
  settings.files.confirmOnUnsavedClose = confirmOnUnsavedClose;
  useSettingsStore.setState({ isHydrated: true, settings });
}

describe("useCloseConfirmation: closing the window", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setConfirm(true);
  });

  it("holds the window open and asks first when a tab has unsaved edits", async () => {
    seed([false, true]);
    const { result } = renderHook(() => useCloseConfirmation({ saveAll: vi.fn(async () => true), saveDocumentById: vi.fn(async () => true) }));
    await waitFor(() => expect(adapter.onCloseRequested).toHaveBeenCalled());

    const event = requestClose();

    expect(event.preventDefault).toHaveBeenCalledOnce();
    await waitFor(() => expect(result.current.pendingCloseRequest).toEqual({ type: "window" }));
    expect(adapter.destroy).not.toHaveBeenCalled();
  });

  it("lets the window close when nothing is unsaved", async () => {
    seed([false, false]);
    const { result } = renderHook(() => useCloseConfirmation({ saveAll: vi.fn(async () => true), saveDocumentById: vi.fn(async () => true) }));
    await waitFor(() => expect(adapter.onCloseRequested).toHaveBeenCalled());

    const event = requestClose();

    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(result.current.pendingCloseRequest).toBeNull();
  });

  it("lets the window close when the confirmation setting is off", async () => {
    seed([true]);
    setConfirm(false);
    renderHook(() => useCloseConfirmation({ saveAll: vi.fn(async () => true), saveDocumentById: vi.fn(async () => true) }));
    await waitFor(() => expect(adapter.onCloseRequested).toHaveBeenCalled());

    expect(requestClose().preventDefault).not.toHaveBeenCalled();
  });

  it("Discard closes the window", async () => {
    seed([true]);
    const { result } = renderHook(() => useCloseConfirmation({ saveAll: vi.fn(async () => true), saveDocumentById: vi.fn(async () => true) }));
    await waitFor(() => expect(adapter.onCloseRequested).toHaveBeenCalled());
    requestClose();
    await waitFor(() => expect(result.current.pendingCloseRequest).not.toBeNull());

    act(() => result.current.confirmPendingClose());

    expect(adapter.destroy).toHaveBeenCalledOnce();
    expect(result.current.pendingCloseRequest).toBeNull();
  });

  it("Cancel keeps the window open", async () => {
    seed([true]);
    const { result } = renderHook(() => useCloseConfirmation({ saveAll: vi.fn(async () => true), saveDocumentById: vi.fn(async () => true) }));
    await waitFor(() => expect(adapter.onCloseRequested).toHaveBeenCalled());
    requestClose();
    await waitFor(() => expect(result.current.pendingCloseRequest).not.toBeNull());

    act(() => result.current.cancelPendingClose());

    expect(adapter.destroy).not.toHaveBeenCalled();
    expect(result.current.pendingCloseRequest).toBeNull();
  });

  it("Save closes the window once everything is saved", async () => {
    seed([true]);
    const saveAll = vi.fn(async () => true);
    const { result } = renderHook(() => useCloseConfirmation({ saveAll, saveDocumentById: vi.fn(async () => true) }));
    await waitFor(() => expect(adapter.onCloseRequested).toHaveBeenCalled());
    requestClose();
    await waitFor(() => expect(result.current.pendingCloseRequest).not.toBeNull());

    await act(() => result.current.saveAndClose());

    expect(saveAll).toHaveBeenCalledOnce();
    expect(adapter.destroy).toHaveBeenCalledOnce();
  });

  it("Save keeps the window open when a save fails or is cancelled", async () => {
    seed([true]);
    const { result } = renderHook(() => useCloseConfirmation({ saveAll: vi.fn(async () => false), saveDocumentById: vi.fn(async () => true) }));
    await waitFor(() => expect(adapter.onCloseRequested).toHaveBeenCalled());
    requestClose();
    await waitFor(() => expect(result.current.pendingCloseRequest).not.toBeNull());

    await act(() => result.current.saveAndClose());

    expect(adapter.destroy).not.toHaveBeenCalled();
    expect(result.current.pendingCloseRequest).toBeNull();
  });
});
