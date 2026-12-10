import { describe, expect, it } from "vitest";
import {
  applySlashCommand,
  getSlashCommandContext,
  matchAllSlashCommands,
  matchSlashCommands,
} from "./slash-commands";

describe("slash commands", () => {
  it("finds a slash token anywhere in the current text", () => {
    const context = getSlashCommandContext("Hello /ta world", 9);

    expect(context).toMatchObject({
      query: "ta",
      from: 6,
      to: 9,
    });
  });

  it("does not trigger inside a url", () => {
    const context = getSlashCommandContext("Visit https://markora.app", 14);

    expect(context).toBeNull();
  });

  it("does not trigger inside a fenced code block", () => {
    const context = getSlashCommandContext("```md\n/table\n```", 11);

    expect(context).toBeNull();
  });

  it("matches commands by alias and label", () => {
    const commands = matchSlashCommands("ta");

    expect(commands.map((command) => command.id)).toContain("table");
    expect(commands.map((command) => command.id)).toContain("taskList");
  });

  it("matches the image command by its alias", () => {
    const commands = matchSlashCommands("img");

    expect(commands.map((command) => command.id)).toContain("image");
  });

  it("replaces the typed slash token with the selected markdown insertion", () => {
    const result = applySlashCommand(
      "Start /table here",
      6,
      12,
      matchSlashCommands("table")[0],
    );

    expect(result.text).toContain("| Column | Value |");
    expect(result.text).not.toContain("/table");
    expect(result.selectionStart).toBe(6);
  });

  it("matches snippets by label and keyword", () => {
    const snippets = [
      { id: "s.1", label: "Signature", content: "\n\n---\n\nBest regards", keywords: ["sign off", "regards"] },
      { id: "s.2", label: "Meeting notes", content: "# Meeting", keywords: ["meeting"] },
    ];

    const byLabel = matchAllSlashCommands("signature", snippets).map((c) => c.id);
    expect(byLabel).toContain("s.1");
    expect(byLabel).not.toContain("s.2");

    const byKeyword = matchAllSlashCommands("regards", snippets).map((c) => c.id);
    expect(byKeyword).toContain("s.1");
  });

  it("inserts snippet content in place of the slash token", () => {
    const snippets = [
      { id: "s.1", label: "Signature", content: "\n\n---\n\nBest regards", keywords: [] },
    ];
    const command = matchAllSlashCommands("signature", snippets)[0];

    const result = applySlashCommand("Hi /sig", 3, 6, command);

    expect(result.text).toBe("Hi \n\n---\n\nBest regardsg");
    expect(result.selectionStart).toBe(3);
    expect(result.selectionEnd).toBe(3 + "\n\n---\n\nBest regards".length);
  });
});
