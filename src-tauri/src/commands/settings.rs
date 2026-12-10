use serde::{Deserialize, Serialize};
use std::{
    fs,
    path::{Path, PathBuf},
};
use tauri::{AppHandle, Manager};

const SETTINGS_FILE_NAME: &str = "settings.json";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ThemePreference {
    System,
    Light,
    Dark,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "kebab-case")]
pub enum ColorScheme {
    Standard,
    Sepia,
    HighContrast,
    Moss,
    Frost,
    Rose,
    Ink,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppearanceSettings {
    pub theme: ThemePreference,
    #[serde(default = "default_color_scheme")]
    pub color_scheme: ColorScheme,
    pub editor_font_size: u16,
    // 1.0 means 100%. Earlier versions stored fixed-point integers (100, 160); the
    // frontend converts those on load, so floats here accept both.
    pub preview_font_scale: f32,
    // Unitless multiplier, e.g. 1.6.
    pub editor_line_height: f32,
    pub show_status_bar: bool,
    // The formatting toolbar row. Files from before this setting lack it: shown.
    #[serde(default = "default_show_formatting_toolbar")]
    pub show_formatting_toolbar: bool,
    // Single-document mode hides the tab strip. Files from before this setting lack it: off.
    #[serde(default)]
    pub single_document_mode: bool,
}

fn default_show_formatting_toolbar() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct EditorSettings {
    pub word_wrap: bool,
    pub line_numbers: bool,
    pub highlight_active_line: bool,
    // Fade every paragraph but the current one in Focus. Files from before Focus lack it: on.
    #[serde(default = "default_focus_dimming")]
    pub focus_dimming: bool,
}

fn default_focus_dimming() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PreviewSettings {
    pub sync_scroll: bool,
    pub open_links_externally: bool,
    pub content_width: PreviewContentWidth,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum PreviewContentWidth {
    Narrow,
    Normal,
    Wide,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FileSettings {
    pub autosave: bool,
    pub restore_previous_session: bool,
    pub confirm_on_unsaved_close: bool,
    /// Where Save As starts for new documents. Empty means the system default. Absent in files
    /// saved before this setting existed.
    #[serde(default)]
    pub default_save_folder: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Snippet {
    pub id: String,
    pub label: String,
    pub content: String,
    pub keywords: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AuthoringDefaults {
    pub new_document_template: String,
    #[serde(default)]
    pub snippets: Vec<Snippet>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct OnboardingSettings {
    // The Tour version the user last finished or skipped; 0 means unseen.
    #[serde(default)]
    pub tour_version: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct UpdateSettings {
    // Check for a new version once at launch.
    #[serde(default = "default_check_automatically")]
    pub check_automatically: bool,
}

impl Default for UpdateSettings {
    fn default() -> Self {
        Self {
            check_automatically: default_check_automatically(),
        }
    }
}

fn default_check_automatically() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MarkoraSettings {
    pub appearance: AppearanceSettings,
    pub editor: EditorSettings,
    pub preview: PreviewSettings,
    pub files: FileSettings,
    pub authoring: AuthoringDefaults,
    // Absent in files saved before the Tour existed.
    #[serde(default)]
    pub onboarding: OnboardingSettings,
    // Absent in files saved before in-app updates existed.
    #[serde(default)]
    pub updates: UpdateSettings,
}

fn default_color_scheme() -> ColorScheme {
    ColorScheme::Frost
}

pub fn default_settings() -> MarkoraSettings {
    MarkoraSettings {
        appearance: AppearanceSettings {
            theme: ThemePreference::System,
            color_scheme: default_color_scheme(),
            editor_font_size: 16,
            preview_font_scale: 1.0,
            editor_line_height: 1.7,
            show_status_bar: true,
            show_formatting_toolbar: default_show_formatting_toolbar(),
            single_document_mode: false,
        },
        editor: EditorSettings {
            word_wrap: true,
            line_numbers: false,
            highlight_active_line: true,
            focus_dimming: default_focus_dimming(),
        },
        preview: PreviewSettings {
            sync_scroll: true,
            open_links_externally: true,
            content_width: PreviewContentWidth::Normal,
        },
        files: FileSettings {
            autosave: false,
            restore_previous_session: false,
            confirm_on_unsaved_close: true,
            default_save_folder: String::new(),
        },
        authoring: AuthoringDefaults {
            new_document_template: "# Welcome to Markora\n\nStart writing your markdown here...\n"
                .into(),
            snippets: vec![
                Snippet {
                    id: "snippet.signature".into(),
                    label: "Signature".into(),
                    content: "\n\n---\n\nBest regards".into(),
                    keywords: vec!["sign off".into(), "closing".into(), "regards".into()],
                },
                Snippet {
                    id: "snippet.meeting-notes".into(),
                    label: "Meeting notes".into(),
                    content: "# Meeting\n\n## Attendees\n\n## Agenda\n\n## Notes\n\n## Action items\n\n- [ ]".into(),
                    keywords: vec!["meeting".into(), "agenda".into(), "minutes".into()],
                },
                Snippet {
                    id: "snippet.to-do-list".into(),
                    label: "To-do list".into(),
                    content: "- [ ]".into(),
                    keywords: vec!["todo".into(), "tasks".into(), "checklist".into()],
                },
            ],
        },
        onboarding: OnboardingSettings::default(),
        updates: UpdateSettings::default(),
    }
}

fn settings_file_path(config_dir: &Path) -> PathBuf {
    config_dir.join(SETTINGS_FILE_NAME)
}

pub fn load_settings_from_dir(config_dir: &Path) -> Result<MarkoraSettings, String> {
    let path = settings_file_path(config_dir);
    if !path.exists() {
        return Ok(default_settings());
    }

    let content = fs::read_to_string(&path).map_err(|error| error.to_string())?;
    serde_json::from_str(&content).map_err(|error| error.to_string())
}

pub fn save_settings_to_dir(
    config_dir: &Path,
    settings: &MarkoraSettings,
) -> Result<MarkoraSettings, String> {
    fs::create_dir_all(config_dir).map_err(|error| error.to_string())?;
    let path = settings_file_path(config_dir);
    let content = serde_json::to_string_pretty(settings).map_err(|error| error.to_string())?;
    fs::write(path, content).map_err(|error| error.to_string())?;
    Ok(settings.clone())
}

pub fn reset_settings_in_dir(config_dir: &Path) -> Result<MarkoraSettings, String> {
    // Reset restores preferences, not history: the recorded tour version stays.
    let onboarding = load_settings_from_dir(config_dir)
        .map(|settings| settings.onboarding)
        .unwrap_or_default();

    let mut defaults = default_settings();
    defaults.onboarding = onboarding;
    if defaults.onboarding != OnboardingSettings::default() {
        // Overwrite in one write so a failure cannot lose the tour version.
        return save_settings_to_dir(config_dir, &defaults);
    }

    let path = settings_file_path(config_dir);
    if path.exists() {
        fs::remove_file(path).map_err(|error| error.to_string())?;
    }
    Ok(defaults)
}

fn resolve_config_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_config_dir().map_err(|error| error.to_string())
}

#[tauri::command]
pub fn load_settings(app: AppHandle) -> Result<MarkoraSettings, String> {
    let config_dir = resolve_config_dir(&app)?;
    load_settings_from_dir(&config_dir)
}

#[tauri::command]
pub fn save_settings(app: AppHandle, settings: MarkoraSettings) -> Result<MarkoraSettings, String> {
    let config_dir = resolve_config_dir(&app)?;
    save_settings_to_dir(&config_dir, &settings)
}

#[tauri::command]
pub fn reset_settings(app: AppHandle) -> Result<MarkoraSettings, String> {
    let config_dir = resolve_config_dir(&app)?;
    reset_settings_in_dir(&config_dir)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{
        env, fs,
        path::PathBuf,
        time::{SystemTime, UNIX_EPOCH},
    };

    fn temp_settings_dir() -> PathBuf {
        let unique = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let path = env::temp_dir().join(format!("markora-settings-{unique}"));
        fs::create_dir_all(&path).unwrap();
        path
    }

    #[test]
    fn new_installs_default_to_the_frost_colour_scheme() {
        assert_eq!(default_settings().appearance.color_scheme, ColorScheme::Frost);
    }

    #[test]
    fn load_settings_returns_defaults_when_file_is_missing() {
        let temp_dir = temp_settings_dir();

        let settings = load_settings_from_dir(&temp_dir).unwrap();

        assert_eq!(settings, default_settings());

        fs::remove_dir_all(temp_dir).ok();
    }

    #[test]
    fn save_then_load_round_trips_settings() {
        let temp_dir = temp_settings_dir();
        let mut settings = default_settings();
        settings.appearance.theme = ThemePreference::Dark;
        settings.authoring.new_document_template = "# Saved".into();

        save_settings_to_dir(&temp_dir, &settings).unwrap();
        let reloaded = load_settings_from_dir(&temp_dir).unwrap();

        assert_eq!(reloaded, settings);

        fs::remove_dir_all(temp_dir).ok();
    }

    #[test]
    fn reset_settings_restores_defaults() {
        let temp_dir = temp_settings_dir();
        let mut settings = default_settings();
        settings.authoring.new_document_template = "# Custom".into();

        save_settings_to_dir(&temp_dir, &settings).unwrap();
        let reset = reset_settings_in_dir(&temp_dir).unwrap();

        assert_eq!(reset, default_settings());
        assert_eq!(load_settings_from_dir(&temp_dir).unwrap(), default_settings());

        fs::remove_dir_all(temp_dir).ok();
    }

    #[test]
    fn load_settings_accepts_files_saved_by_earlier_versions() {
        let temp_dir = temp_settings_dir();
        let path = settings_file_path(&temp_dir);
        let legacy_settings = r##"{
  "appearance": {
    "theme": "system",
    "editorFontSize": 15,
    "previewFontScale": 100,
    "editorLineHeight": 160,
    "splitRatio": 50,
    "showStatusBar": true
  },
  "editor": {
    "wordWrap": true,
    "lineNumbers": false,
    "highlightActiveLine": true,
    "tabSize": 2,
    "softTabs": true
  },
  "preview": {
    "syncScroll": true,
    "openLinksExternally": true,
    "contentWidth": "normal"
  },
  "files": {
    "autosave": false,
    "restorePreviousSession": false,
    "confirmOnUnsavedClose": true
  },
  "authoring": {
    "newDocumentTemplate": "# Legacy"
  }
}"##;

        fs::write(&path, legacy_settings).unwrap();

        let settings = load_settings_from_dir(&temp_dir).unwrap();

        // Removed keys (splitRatio, tabSize, softTabs) are ignored, and the old
        // fixed-point numbers load as-is for the frontend to convert.
        assert_eq!(settings.appearance.editor_line_height, 160.0);
        assert_eq!(settings.appearance.preview_font_scale, 100.0);
        assert_eq!(settings.authoring.new_document_template, "# Legacy");

        fs::remove_dir_all(temp_dir).ok();
    }

    #[test]
    fn accepts_the_decimal_values_the_frontend_sends() {
        // The frontend's defaults use 1.6 and 1 (not 160 and 100); u16 fields rejected these.
        let payload = r##"{
  "appearance": {
    "theme": "dark", "colorScheme": "sepia", "editorFontSize": 18,
    "previewFontScale": 1.25, "editorLineHeight": 1.6, "showStatusBar": true
  },
  "editor": { "wordWrap": false, "lineNumbers": true, "highlightActiveLine": false },
  "preview": { "syncScroll": true, "openLinksExternally": true, "contentWidth": "wide" },
  "files": { "autosave": false, "restorePreviousSession": false, "confirmOnUnsavedClose": true },
  "authoring": { "newDocumentTemplate": "# Hi" }
}"##;

        let settings: MarkoraSettings = serde_json::from_str(payload).unwrap();

        assert_eq!(settings.appearance.editor_line_height, 1.6);
        assert_eq!(settings.appearance.preview_font_scale, 1.25);
        assert!(!settings.editor.word_wrap);
    }

    #[test]
    fn legacy_settings_file_without_onboarding_counts_as_unseen() {
        let temp_dir = temp_settings_dir();
        let legacy = r##"{
  "appearance": { "theme": "system", "editorFontSize": 16, "previewFontScale": 1.0,
                  "editorLineHeight": 1.7, "showStatusBar": true },
  "editor": { "wordWrap": true, "lineNumbers": false, "highlightActiveLine": true },
  "preview": { "syncScroll": true, "openLinksExternally": true, "contentWidth": "normal" },
  "files": { "autosave": false, "restorePreviousSession": false, "confirmOnUnsavedClose": true },
  "authoring": { "newDocumentTemplate": "# Legacy" }
}"##;
        fs::write(settings_file_path(&temp_dir), legacy).unwrap();

        let settings = load_settings_from_dir(&temp_dir).unwrap();

        assert_eq!(settings.onboarding.tour_version, 0);

        fs::remove_dir_all(temp_dir).ok();
    }

    #[test]
    fn legacy_settings_file_without_updates_checks_automatically() {
        let temp_dir = temp_settings_dir();
        let legacy = r##"{
  "appearance": { "theme": "system", "editorFontSize": 16, "previewFontScale": 1.0,
                  "editorLineHeight": 1.7, "showStatusBar": true },
  "editor": { "wordWrap": true, "lineNumbers": false, "highlightActiveLine": true },
  "preview": { "syncScroll": true, "openLinksExternally": true, "contentWidth": "normal" },
  "files": { "autosave": false, "restorePreviousSession": false, "confirmOnUnsavedClose": true },
  "authoring": { "newDocumentTemplate": "# Legacy" }
}"##;
        fs::write(settings_file_path(&temp_dir), legacy).unwrap();

        let settings = load_settings_from_dir(&temp_dir).unwrap();

        assert!(settings.updates.check_automatically);

        fs::remove_dir_all(temp_dir).ok();
    }

    #[test]
    fn legacy_settings_file_without_formatting_toolbar_shows_it() {
        let temp_dir = temp_settings_dir();
        let legacy = r##"{
  "appearance": { "theme": "system", "editorFontSize": 16, "previewFontScale": 1.0,
                  "editorLineHeight": 1.7, "showStatusBar": true },
  "editor": { "wordWrap": true, "lineNumbers": false, "highlightActiveLine": true },
  "preview": { "syncScroll": true, "openLinksExternally": true, "contentWidth": "normal" },
  "files": { "autosave": false, "restorePreviousSession": false, "confirmOnUnsavedClose": true },
  "authoring": { "newDocumentTemplate": "# Legacy" }
}"##;
        fs::write(settings_file_path(&temp_dir), legacy).unwrap();

        let settings = load_settings_from_dir(&temp_dir).unwrap();

        assert!(settings.appearance.show_formatting_toolbar);

        fs::remove_dir_all(temp_dir).ok();
    }

    #[test]
    fn hiding_the_formatting_toolbar_round_trips_and_reset_restores_it() {
        let temp_dir = temp_settings_dir();
        let mut settings = default_settings();
        settings.appearance.show_formatting_toolbar = false;
        save_settings_to_dir(&temp_dir, &settings).unwrap();

        let reloaded = load_settings_from_dir(&temp_dir).unwrap();
        assert!(!reloaded.appearance.show_formatting_toolbar);

        let reset = reset_settings_in_dir(&temp_dir).unwrap();
        assert!(reset.appearance.show_formatting_toolbar);

        fs::remove_dir_all(temp_dir).ok();
    }

    #[test]
    fn legacy_settings_file_without_single_document_mode_keeps_tabs() {
        let temp_dir = temp_settings_dir();
        let legacy = r##"{
  "appearance": { "theme": "system", "editorFontSize": 16, "previewFontScale": 1.0,
                  "editorLineHeight": 1.7, "showStatusBar": true },
  "editor": { "wordWrap": true, "lineNumbers": false, "highlightActiveLine": true },
  "preview": { "syncScroll": true, "openLinksExternally": true, "contentWidth": "normal" },
  "files": { "autosave": false, "restorePreviousSession": false, "confirmOnUnsavedClose": true },
  "authoring": { "newDocumentTemplate": "# Legacy" }
}"##;
        fs::write(settings_file_path(&temp_dir), legacy).unwrap();

        let settings = load_settings_from_dir(&temp_dir).unwrap();

        assert!(!settings.appearance.single_document_mode);

        fs::remove_dir_all(temp_dir).ok();
    }

    #[test]
    fn single_document_mode_round_trips_and_reset_turns_it_off() {
        let temp_dir = temp_settings_dir();
        let mut settings = default_settings();
        settings.appearance.single_document_mode = true;
        save_settings_to_dir(&temp_dir, &settings).unwrap();

        let reloaded = load_settings_from_dir(&temp_dir).unwrap();
        assert!(reloaded.appearance.single_document_mode);

        let reset = reset_settings_in_dir(&temp_dir).unwrap();
        assert!(!reset.appearance.single_document_mode);

        fs::remove_dir_all(temp_dir).ok();
    }

    #[test]
    fn legacy_settings_file_without_focus_dimming_dims_by_default() {
        let temp_dir = temp_settings_dir();
        let legacy = r##"{
  "appearance": { "theme": "system", "editorFontSize": 16, "previewFontScale": 1.0,
                  "editorLineHeight": 1.7, "showStatusBar": true },
  "editor": { "wordWrap": true, "lineNumbers": false, "highlightActiveLine": true },
  "preview": { "syncScroll": true, "openLinksExternally": true, "contentWidth": "normal" },
  "files": { "autosave": false, "restorePreviousSession": false, "confirmOnUnsavedClose": true },
  "authoring": { "newDocumentTemplate": "# Legacy" }
}"##;
        fs::write(settings_file_path(&temp_dir), legacy).unwrap();

        let settings = load_settings_from_dir(&temp_dir).unwrap();

        assert!(settings.editor.focus_dimming);

        fs::remove_dir_all(temp_dir).ok();
    }

    #[test]
    fn focus_dimming_opt_out_round_trips_and_reset_restores_it() {
        let temp_dir = temp_settings_dir();
        let mut settings = default_settings();
        settings.editor.focus_dimming = false;
        save_settings_to_dir(&temp_dir, &settings).unwrap();

        let reloaded = load_settings_from_dir(&temp_dir).unwrap();
        assert!(!reloaded.editor.focus_dimming);

        let reset = reset_settings_in_dir(&temp_dir).unwrap();
        assert!(reset.editor.focus_dimming);

        fs::remove_dir_all(temp_dir).ok();
    }

    #[test]
    fn update_check_opt_out_round_trips_and_reset_restores_it() {
        let temp_dir = temp_settings_dir();
        let mut settings = default_settings();
        settings.updates.check_automatically = false;
        save_settings_to_dir(&temp_dir, &settings).unwrap();

        let reloaded = load_settings_from_dir(&temp_dir).unwrap();
        assert!(!reloaded.updates.check_automatically);

        let reset = reset_settings_in_dir(&temp_dir).unwrap();
        assert!(reset.updates.check_automatically);

        fs::remove_dir_all(temp_dir).ok();
    }

    #[test]
    fn tour_version_defaults_to_unseen_and_round_trips() {
        let temp_dir = temp_settings_dir();
        assert_eq!(default_settings().onboarding.tour_version, 0);

        let mut settings = default_settings();
        settings.onboarding.tour_version = 1;
        save_settings_to_dir(&temp_dir, &settings).unwrap();

        let reloaded = load_settings_from_dir(&temp_dir).unwrap();
        assert_eq!(reloaded.onboarding.tour_version, 1);

        fs::remove_dir_all(temp_dir).ok();
    }

    #[test]
    fn reset_settings_keeps_the_recorded_tour_version() {
        let temp_dir = temp_settings_dir();
        let mut settings = default_settings();
        settings.authoring.new_document_template = "# Custom".into();
        settings.onboarding.tour_version = 1;
        save_settings_to_dir(&temp_dir, &settings).unwrap();

        let reset = reset_settings_in_dir(&temp_dir).unwrap();

        assert_eq!(reset.authoring, default_settings().authoring);
        assert_eq!(reset.onboarding.tour_version, 1);
        assert_eq!(load_settings_from_dir(&temp_dir).unwrap(), reset);

        fs::remove_dir_all(temp_dir).ok();
    }

    #[test]
    fn every_saved_color_scheme_id_reads_back_to_its_variant() {
        // These ids are written by the frontend (features/settings/color-schemes.ts), so serde's
        // kebab-case names must match them exactly; an id it didn't know would reject the whole file.
        let expected = [
            ("standard", ColorScheme::Standard),
            ("sepia", ColorScheme::Sepia),
            ("high-contrast", ColorScheme::HighContrast),
            ("moss", ColorScheme::Moss),
            ("frost", ColorScheme::Frost),
            ("rose", ColorScheme::Rose),
            ("ink", ColorScheme::Ink),
        ];

        for (id, variant) in expected {
            let read: ColorScheme = serde_json::from_str(&format!("\"{id}\"")).unwrap();
            assert_eq!(read, variant, "{id}");
            assert_eq!(serde_json::to_string(&variant).unwrap(), format!("\"{id}\""));
        }
    }

    #[test]
    fn load_settings_defaults_missing_color_scheme_for_existing_files() {
        let temp_dir = temp_settings_dir();
        let path = settings_file_path(&temp_dir);
        let legacy_settings = r##"{
  "appearance": {
    "theme": "system",
    "editorFontSize": 15,
    "previewFontScale": 100,
    "editorLineHeight": 160,
    "splitRatio": 50,
    "showStatusBar": true
  },
  "editor": {
    "wordWrap": true,
    "lineNumbers": false,
    "highlightActiveLine": true,
    "tabSize": 2,
    "softTabs": true
  },
  "preview": {
    "syncScroll": true,
    "openLinksExternally": true,
    "contentWidth": "normal",
    "readerTheme": "paper"
  },
  "files": {
    "autosave": false,
    "restorePreviousSession": false,
    "confirmOnUnsavedClose": true
  },
  "authoring": {
    "newDocumentTemplate": "# Legacy"
  }
}"##;

        fs::write(&path, legacy_settings).unwrap();

        let settings = load_settings_from_dir(&temp_dir).unwrap();

        // The save folder was added later too: an old file has none, which means the system default.
        assert_eq!(settings.files.default_save_folder, "");
        // A file saved before colour schemes existed has no choice recorded, so it gets the default.
        assert_eq!(settings.appearance.color_scheme, ColorScheme::Frost);

        fs::remove_dir_all(temp_dir).ok();
    }

    #[test]
    fn default_save_folder_is_optional_and_round_trips() {
        let old: FileSettings = serde_json::from_str(
            r#"{"autosave":false,"restorePreviousSession":false,"confirmOnUnsavedClose":true}"#,
        )
        .unwrap();
        assert_eq!(old.default_save_folder, "");

        let chosen: FileSettings = serde_json::from_str(
            r#"{"autosave":false,"restorePreviousSession":false,"confirmOnUnsavedClose":true,"defaultSaveFolder":"/notes/save-here"}"#,
        )
        .unwrap();
        assert_eq!(chosen.default_save_folder, "/notes/save-here");
        assert!(serde_json::to_string(&chosen).unwrap().contains("\"defaultSaveFolder\""));
    }
}
