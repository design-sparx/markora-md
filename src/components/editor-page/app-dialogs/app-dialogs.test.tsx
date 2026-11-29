import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppDialogs } from "./app-dialogs";
import { readShortcuts } from "../../shortcut-keys";

const { openExternal } = vi.hoisted(() => ({ openExternal: vi.fn(() => Promise.resolve()) }));
vi.mock("../../../platform/links", () => ({ getLinkAdapter: () => ({ openExternal }) }));

function renderDialogs(overrides: Partial<Parameters<typeof AppDialogs>[0]> = {}) {
  const handlers = {
    onCancelClose: vi.fn(),
    onConfirmClose: vi.fn(),
    onSaveAndClose: vi.fn(),
    onShortcutsOpenChange: vi.fn(),
    onAboutOpenChange: vi.fn(),
    onReleaseNotesOpenChange: vi.fn(),
  };
  render(
    <AppDialogs
      version="9.9.9"
      pendingCloseRequest={null}
      shortcutsOpen={false}
      aboutOpen={false}
      releaseNotesOpen={false}
      {...handlers}
      {...overrides}
    />,
  );
  return handlers;
}

describe("AppDialogs", () => {
  it("shows nothing until a dialog is asked for", () => {
    renderDialogs();

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  describe("discard unsaved changes", () => {
    it("is an alert dialog that asks about one tab", () => {
      renderDialogs({ pendingCloseRequest: { type: "single", documentId: "d1" } });

      const dialog = screen.getByRole("alertdialog", { name: "Discard unsaved changes?" });
      expect(within(dialog).getByText(/Discard them and close the tab\?/)).toBeInTheDocument();
    });

    it("words the question differently when closing every tab", () => {
      renderDialogs({ pendingCloseRequest: { type: "all" } });

      expect(screen.getByText(/close every tab\?/)).toBeInTheDocument();
      expect(screen.getByText(/across your open documents/)).toBeInTheDocument();
    });

    it("offers Save, Discard and Cancel when the whole window is closing", async () => {
      const user = userEvent.setup();
      const handlers = renderDialogs({ pendingCloseRequest: { type: "window" } });

      const dialog = screen.getByRole("alertdialog", { name: "Save changes before closing?" });
      expect(within(dialog).getByText(/before closing Markora/)).toBeInTheDocument();
      expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeInTheDocument();
      expect(within(dialog).getByRole("button", { name: "Discard" })).toBeInTheDocument();

      await user.click(within(dialog).getByRole("button", { name: "Save" }));
      expect(handlers.onSaveAndClose).toHaveBeenCalledOnce();
    });

    it("has no Save button when only tabs are closing", () => {
      renderDialogs({ pendingCloseRequest: { type: "all" } });

      expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
    });

    it("discards when confirmed", async () => {
      const user = userEvent.setup();
      const handlers = renderDialogs({ pendingCloseRequest: { type: "single", documentId: "d1" } });

      await user.click(screen.getByRole("button", { name: "Discard" }));

      expect(handlers.onConfirmClose).toHaveBeenCalledTimes(1);
      expect(handlers.onCancelClose).not.toHaveBeenCalled();
    });

    it("keeps the document when cancelled", async () => {
      const user = userEvent.setup();
      const handlers = renderDialogs({ pendingCloseRequest: { type: "single", documentId: "d1" } });

      await user.click(screen.getByRole("button", { name: "Cancel" }));

      expect(handlers.onCancelClose).toHaveBeenCalledTimes(1);
      expect(handlers.onConfirmClose).not.toHaveBeenCalled();
    });

    it("closes on Escape without discarding (#6)", async () => {
      const user = userEvent.setup();
      const handlers = renderDialogs({ pendingCloseRequest: { type: "single", documentId: "d1" } });

      await user.keyboard("{Escape}");

      expect(handlers.onCancelClose).toHaveBeenCalledTimes(1);
      expect(handlers.onConfirmClose).not.toHaveBeenCalled();
    });

    it("moves focus into the dialog and keeps Tab inside it (#6)", async () => {
      const user = userEvent.setup();
      renderDialogs({ pendingCloseRequest: { type: "single", documentId: "d1" } });
      const dialog = screen.getByRole("alertdialog");

      expect(dialog.contains(document.activeElement)).toBe(true);
      for (let presses = 0; presses < 6; presses += 1) {
        await user.tab();
        expect(dialog.contains(document.activeElement)).toBe(true);
      }
    });
  });

  describe("keyboard shortcuts", () => {
    it("lists each shortcut with the platform's modifier", () => {
      renderDialogs({ shortcutsOpen: true });

      const dialog = screen.getByRole("dialog", { name: "Keyboard Shortcuts" });
      expect(readShortcuts(dialog)).toEqual(expect.arrayContaining(["Ctrl+N", "Ctrl+Shift+S"]));
      expect(within(dialog).getByText("Next tab")).toBeInTheDocument();
    });

    // Two shortcuts for one action would otherwise read as a single five-key combination.
    it("separates alternative shortcuts for the same action with \"or\"", () => {
      renderDialogs({ shortcutsOpen: true });

      const row = screen.getByText("Open the command palette").closest("div")!;
      expect(readShortcuts(row)).toEqual(["Ctrl+K", "Ctrl+Shift+P"]);
      expect(row).toHaveTextContent(/Ctrl\s*K\s*or\s*Ctrl/);
    });

    it("closes from its Close button and from Escape", async () => {
      const user = userEvent.setup();
      const handlers = renderDialogs({ shortcutsOpen: true });

      await user.click(screen.getAllByRole("button", { name: "Close" })[0]);
      await user.keyboard("{Escape}");

      expect(handlers.onShortcutsOpenChange).toHaveBeenCalledWith(false);
    });
  });

  it("shows the version and a privacy link in About that opens outside the app", async () => {
    renderDialogs({ aboutOpen: true });

    const dialog = screen.getByRole("dialog", { name: "About Markora" });
    expect(within(dialog).getByText("Version 9.9.9")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("link", { name: "Privacy Policy" }));
    expect(openExternal).toHaveBeenCalledWith("https://design-sparx.github.io/markora-md/privacy");
  });

  it("links to the terms of use in About", async () => {
    renderDialogs({ aboutOpen: true });

    const dialog = screen.getByRole("dialog", { name: "About Markora" });
    await userEvent.click(within(dialog).getByRole("link", { name: "Terms of Use" }));
    expect(openExternal).toHaveBeenCalledWith("https://design-sparx.github.io/markora-md/terms");
  });

  it("links to the repository and feedback in About", async () => {
    renderDialogs({ aboutOpen: true });

    const dialog = screen.getByRole("dialog", { name: "About Markora" });
    await userEvent.click(within(dialog).getByRole("link", { name: "Star on GitHub" }));
    expect(openExternal).toHaveBeenLastCalledWith("https://github.com/design-sparx/markora-md");
    await userEvent.click(within(dialog).getByRole("link", { name: "Send feedback" }));
    expect(openExternal).toHaveBeenLastCalledWith("https://github.com/design-sparx/markora-md/issues/new/choose");
  });

  it("points release notes at the releases page", () => {
    renderDialogs({ releaseNotesOpen: true });

    const dialog = screen.getByRole("dialog", { name: "Release Notes" });
    expect(within(dialog).getByText("Version 9.9.9")).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: "View all releases" })).toHaveAttribute(
      "href",
      "https://design-sparx.github.io/markora-md/versions",
    );
  });
});
