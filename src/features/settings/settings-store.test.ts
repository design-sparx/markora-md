import { beforeEach, describe, expect, it } from "vitest";
import { createDefaultSettings } from "./settings-schema";
import { useSettingsStore } from "./settings-store";

describe("settings-store", () => {
  beforeEach(() => {
    useSettingsStore.getState().reset();
  });

  it("hydrates from loaded settings", () => {
    const loaded = createDefaultSettings();
    loaded.appearance.theme = "dark";
    loaded.authoring.newDocumentTemplate = "# Loaded";

    useSettingsStore.getState().hydrate(loaded);

    expect(useSettingsStore.getState().settings.appearance.theme).toBe("dark");
    expect(useSettingsStore.getState().templateDraft).toBe("# Loaded");
    expect(useSettingsStore.getState().isHydrated).toBe(true);
  });

  it("updates nested settings fields", () => {
    useSettingsStore.getState().updateAppearance({
      theme: "light",
      colorScheme: "sepia",
      showStatusBar: false,
    });

    expect(useSettingsStore.getState().settings.appearance.theme).toBe("light");
    expect(useSettingsStore.getState().settings.appearance.colorScheme).toBe("sepia");
    expect(useSettingsStore.getState().settings.appearance.showStatusBar).toBe(false);
  });

  it("updates editor settings fields", () => {
    useSettingsStore.getState().updateEditor({ lineNumbers: false });

    expect(useSettingsStore.getState().settings.editor.lineNumbers).toBe(false);
  });

  it("updates preview settings fields", () => {
    useSettingsStore.getState().updatePreview({ contentWidth: "wide" });

    expect(useSettingsStore.getState().settings.preview.contentWidth).toBe("wide");
  });

  it("records the tour version", () => {
    useSettingsStore.getState().updateOnboarding({ tourVersion: 1 });

    expect(useSettingsStore.getState().settings.onboarding.tourVersion).toBe(1);
  });

  it("keeps the recorded tour version when hydrated from settings that carry it", () => {
    const stored = createDefaultSettings();
    stored.onboarding.tourVersion = 1;

    useSettingsStore.getState().hydrate(stored);

    expect(useSettingsStore.getState().settings.onboarding.tourVersion).toBe(1);
  });

  it("resets back to defaults", () => {
    useSettingsStore.getState().updateFiles({ autosave: true });
    useSettingsStore.getState().setTemplateDraft("# Changed");
    useSettingsStore.getState().saveTemplateDraft();

    useSettingsStore.getState().reset();

    expect(useSettingsStore.getState().settings).toEqual(createDefaultSettings());
    expect(useSettingsStore.getState().templateDraft).toBe(
      createDefaultSettings().authoring.newDocumentTemplate,
    );
  });

  it("keeps the template draft separate until saved", () => {
    const original = useSettingsStore.getState().settings.authoring.newDocumentTemplate;

    useSettingsStore.getState().setTemplateDraft("# Draft");

    expect(useSettingsStore.getState().templateDraft).toBe("# Draft");
    expect(useSettingsStore.getState().settings.authoring.newDocumentTemplate).toBe(original);

    useSettingsStore.getState().saveTemplateDraft();

    expect(useSettingsStore.getState().settings.authoring.newDocumentTemplate).toBe("# Draft");
  });

  describe("snippets", () => {
    it("starts with the default snippets", () => {
      expect(useSettingsStore.getState().settings.authoring.snippets.length).toBeGreaterThan(0);
    });

    it("adds a snippet", () => {
      const before = useSettingsStore.getState().settings.authoring.snippets.length;

      useSettingsStore.getState().addSnippet({
        id: "snippet.test",
        label: "Test",
        content: "test content",
        keywords: ["t"],
      });

      const snippets = useSettingsStore.getState().settings.authoring.snippets;
      expect(snippets).toHaveLength(before + 1);
      expect(snippets.find((s) => s.id === "snippet.test")?.label).toBe("Test");
    });

    it("updates a snippet by id", () => {
      useSettingsStore.getState().addSnippet({
        id: "snippet.to-update",
        label: "Before",
        content: "old",
        keywords: [],
      });

      useSettingsStore.getState().updateSnippet("snippet.to-update", { label: "After", content: "new" });

      expect(useSettingsStore.getState().settings.authoring.snippets.find((s) => s.id === "snippet.to-update")).toMatchObject({
        label: "After",
        content: "new",
      });
    });

    it("deletes a snippet by id", () => {
      useSettingsStore.getState().addSnippet({
        id: "snippet.to-delete",
        label: "Gone",
        content: "delete me",
        keywords: [],
      });

      useSettingsStore.getState().deleteSnippet("snippet.to-delete");

      expect(useSettingsStore.getState().settings.authoring.snippets.find((s) => s.id === "snippet.to-delete")).toBeUndefined();
    });
  });
});

describe("updateUpdates", () => {
  it("changes the automatic update check", () => {
    useSettingsStore.getState().updateUpdates({ checkAutomatically: false });

    expect(useSettingsStore.getState().settings.updates.checkAutomatically).toBe(false);
  });
});
