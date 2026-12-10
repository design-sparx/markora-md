import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MobileMenu } from "./mobile-menu";
import type { AppCommand } from "../../../features/commands/palette-commands";

const commands: AppCommand[] = [
  { id: "file.new", label: "New", group: "File", enabled: true, run: vi.fn() },
  { id: "file.open", label: "Open", group: "File", enabled: true, run: vi.fn() },
  { id: "format.bold", label: "Bold", group: "Format", enabled: true, run: vi.fn() },
  { id: "format.italic", label: "Italic", group: "Format", enabled: true, run: vi.fn() },
  { id: "view.focus", label: "Focus", group: "View", enabled: true, checked: true, run: vi.fn() },
  { id: "help.about", label: "About Markora", group: "Help", enabled: true, run: vi.fn() },
];

describe("MobileMenu", () => {
  it("shows a hamburger button with Menu label", () => {
    render(<MobileMenu commands={commands} />);

    expect(screen.getByRole("button", { name: /menu/i })).toBeInTheDocument();
  });

  it("groups commands by group in the bottom sheet", async () => {
    render(<MobileMenu commands={commands} />);

    await userEvent.click(screen.getByRole("button", { name: /menu/i }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("File")).toBeInTheDocument();
    expect(screen.getByText("Format")).toBeInTheDocument();
    expect(screen.getByText("View")).toBeInTheDocument();
    expect(screen.getByText("Help")).toBeInTheDocument();
  });

  it("runs a command when its row is tapped", async () => {
    render(<MobileMenu commands={commands} />);

    await userEvent.click(screen.getByRole("button", { name: /menu/i }));
    await userEvent.click(screen.getByRole("button", { name: /bold/i }));

    expect(commands.find((c) => c.id === "format.bold")!.run).toHaveBeenCalledTimes(1);
  });

  it("does not run disabled commands", async () => {
    const disabledRun = vi.fn();
    const disabledCommands: AppCommand[] = [
      ...commands,
      { id: "file.save", label: "Save", group: "File", enabled: false, run: disabledRun },
    ];
    render(<MobileMenu commands={disabledCommands} />);

    await userEvent.click(screen.getByRole("button", { name: /menu/i }));
    const saveButton = screen.getByRole("button", { name: /save/i });
    expect(saveButton).toBeDisabled();
    await userEvent.click(saveButton);

    expect(disabledRun).not.toHaveBeenCalled();
  });

  it("shows a checkmark next to checked commands", async () => {
    render(<MobileMenu commands={commands} />);

    await userEvent.click(screen.getByRole("button", { name: /menu/i }));

    const focusButton = screen.getByRole("button", { name: /focus/i });
    expect(focusButton).toHaveClass("bg-accent");
    expect(focusButton).toHaveTextContent("Focus");
  });
});
