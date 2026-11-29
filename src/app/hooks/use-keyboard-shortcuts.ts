import { useEffect } from "react";
import { useDocumentStore } from "../../store/document";
import type { ZoomDirection } from "../../features/settings/zoom";

interface ShortcutHandlers {
  onNew: () => void;
  onOpen: () => void | Promise<void>;
  onSave: () => unknown;
  onSaveAs: () => unknown;
  /** Ctrl/Cmd+K or Ctrl/Cmd+Shift+P. */
  onCommandPalette?: () => void;
  /** Ctrl/Cmd+Shift+F. */
  onToggleFocus?: () => void;
  /** Ctrl/Cmd+Plus, Minus, 0 and Ctrl/Cmd+wheel. */
  onZoom?: (direction: ZoomDirection) => void;
}

/** The zoom direction for a key, or undefined. Plus is also reached as "=" (unshifted) and minus as "_" (shifted). */
function zoomDirectionForKey(key: string): ZoomDirection | undefined {
  if (key === "+" || key === "=") return "in";
  if (key === "-" || key === "_") return "out";
  if (key === "0") return "reset";
  return undefined;
}

/** Global Ctrl/Cmd shortcuts: N, O, S, Shift+S, K / Shift+P (command palette), Shift+F (Focus), +/-/0 and wheel (zoom) and Ctrl+Tab / Ctrl+Shift+Tab tab cycling. */
export function useKeyboardShortcuts({ onNew, onOpen, onSave, onSaveAs, onCommandPalette, onToggleFocus, onZoom }: ShortcutHandlers) {
  const selectDocument = useDocumentStore((state) => state.selectDocument);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Support both Windows/Linux Ctrl shortcuts and macOS Command shortcuts.
      const mod = event.ctrlKey || event.metaKey;
      if (!mod) return;

      const zoom = zoomDirectionForKey(event.key);
      if (zoom) {
        // Stop the webview's own page zoom, which would scale the chrome too.
        event.preventDefault();
        onZoom?.(zoom);
        return;
      }

      const key = event.key.toLowerCase();
      if ((key === "k" && !event.shiftKey) || (key === "p" && event.shiftKey)) {
        event.preventDefault();
        onCommandPalette?.();
      }

      if (key === "f" && event.shiftKey) {
        event.preventDefault();
        onToggleFocus?.();
      }

      if (event.key === "n") {
        event.preventDefault();
        void onNew();
      }

      if (event.key === "Tab") {
        const { openDocuments, activeDocumentId } = useDocumentStore.getState();
        if (openDocuments.length > 1) {
          event.preventDefault();
          const activeIndex = openDocuments.findIndex((document) => document.id === activeDocumentId);
          const offset = event.shiftKey ? -1 : 1;
          const nextIndex = (activeIndex + offset + openDocuments.length) % openDocuments.length;
          selectDocument(openDocuments[nextIndex].id);
        }
      }

      if (event.key === "o") {
        event.preventDefault();
        void onOpen();
      }

      if (event.key === "s" && !event.shiftKey) {
        event.preventDefault();
        void onSave();
      }

      if (event.key === "s" && event.shiftKey) {
        event.preventDefault();
        void onSaveAs();
      }
    };

    const onWheel = (event: WheelEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.deltaY === 0) return;
      // Ctrl+wheel (and trackpad pinch, which browsers report the same way) would otherwise zoom the whole page.
      event.preventDefault();
      onZoom?.(event.deltaY < 0 ? "in" : "out");
    };

    window.addEventListener("keydown", onKeyDown);
    // Not passive: a passive listener cannot preventDefault.
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("wheel", onWheel);
    };
  }, [onCommandPalette, onNew, onOpen, onSave, onSaveAs, onToggleFocus, onZoom, selectDocument]);
}
