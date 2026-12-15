use std::path::{Component, Path, PathBuf};

use pulldown_cmark::{html, CowStr, Event, Options, Parser, Tag};

/// Placeholder prefix for block math (`$$...$$`) inserted before parsing so
/// pulldown-cmark (which has no math support) leaves the LaTeX untouched.
const MATH_BLOCK_PREFIX: &str = "MARKORA_MATH_BLOCK_";
/// Placeholder prefix for inline math (`$...$`).
const MATH_INLINE_PREFIX: &str = "MARKORA_MATH_INLINE_";

// Exposes this Rust function to the frontend through Tauri's invoke bridge.
// `document_path` is the open file's path (None for unsaved documents); relative
// image links are resolved against its folder so `![](./img.png)` works (issue #3).
#[tauri::command]
pub fn parse_markdown(markdown: &str, document_path: Option<String>) -> String {
    let mut options = Options::empty();
    // pulldown-cmark keeps several GitHub-style markdown features opt-in.
    options.insert(Options::ENABLE_STRIKETHROUGH);
    options.insert(Options::ENABLE_TABLES);
    options.insert(Options::ENABLE_FOOTNOTES);
    options.insert(Options::ENABLE_TASKLISTS);

    // pulldown-cmark has no math support, so `$...$` and `$$...$$` would be
    // emitted as literal text. Extract them into placeholders before parsing,
    // then restore them as `<span class="math inline">` /
    // `<div class="math block">` markers after push_html so the shared frontend
    // post-processor (KaTeX) can render them identically on both platforms.
    let (work, block_latex) = extract_math_blocks(markdown);
    let (work, inline_latex) = extract_math_inlines(&work);

    let base_dir = document_path
        .as_deref()
        .and_then(|path| Path::new(path).parent())
        .map(Path::to_path_buf);

    // The parser yields an iterator of markdown events; we rewrite image events, then
    // push_html turns the stream into a String.
    let parser = Parser::new_ext(&work, options).map(|event| match event {
        Event::Start(Tag::Image { link_type, dest_url, title, id }) => {
            let dest_url = match &base_dir {
                Some(dir) => resolve_image_url(dir, &dest_url).map_or(dest_url, CowStr::from),
                None => dest_url,
            };
            Event::Start(Tag::Image { link_type, dest_url, title, id })
        }
        other => other,
    });

    let mut html_output = String::new();
    html::push_html(&mut html_output, parser);

    // Restore block math markers, then inline math markers (block prefix is longer so
    // it can't be confused with an inline placeholder).
    let mut html_output = restore_math(html_output, &block_latex, MATH_BLOCK_PREFIX, true);
    html_output = restore_math(html_output, &inline_latex, MATH_INLINE_PREFIX, false);

    html_output
}

/// Turns a relative image link into a URL the webview can load through Tauri's asset
/// protocol. Returns None for anything that isn't a plain relative path.
fn resolve_image_url(base_dir: &Path, url: &str) -> Option<String> {
    let is_relative = !url.is_empty()
        && !url.contains(':') // http:, https:, data:, C:\ ...
        && !url.starts_with('/')
        && !url.starts_with('\\')
        && !url.starts_with('#');
    if !is_relative {
        return None;
    }

    // Drop any ?query or #fragment, then join and tidy `.`/`..` segments lexically.
    let path_part = url.split(['?', '#']).next().unwrap_or(url);
    let mut resolved = PathBuf::new();
    for component in base_dir.join(path_part).components() {
        match component {
            Component::ParentDir => {
                resolved.pop();
            }
            Component::CurDir => {}
            other => resolved.push(other),
        }
    }

    Some(asset_url(&resolved))
}

/// Mirrors `convertFileSrc` from @tauri-apps/api: Windows (and Android) serve assets from
/// http://asset.localhost, other platforms from the asset:// scheme.
fn asset_url(path: &Path) -> String {
    let encoded = encode_uri_component(&path.to_string_lossy());
    if cfg!(any(windows, target_os = "android")) {
        format!("http://asset.localhost/{encoded}")
    } else {
        format!("asset://localhost/{encoded}")
    }
}

/// Same output as JavaScript's encodeURIComponent.
fn encode_uri_component(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    for byte in value.bytes() {
        let keep = byte.is_ascii_alphanumeric() || b"-_.!~*'()".contains(&byte);
        if keep {
            out.push(byte as char);
        } else {
            out.push_str(&format!("%{byte:02X}"));
        }
    }
    out
}

/// Replaces every `$$...$$` block with a placeholder, returning the modified
/// string and the LaTeX bodies in order. Blocks are extracted before inlines so
/// `$$` is never mistaken for two adjacent inline delimiters. pulldown-cmark has
/// no math support, so placeholders let the LaTeX pass through the parser
/// untouched; `restore_math` turns them back into KaTeX markers after push_html.
fn extract_math_blocks(markdown: &str) -> (String, Vec<String>) {
    let mut out = String::new();
    let mut latex_list = Vec::new();
    let mut remaining = markdown;
    let mut index = 0usize;

    while let Some(start) = remaining.find("$$") {
        out.push_str(&remaining[..start]);
        let after = &remaining[start + 2..];
        match after.find("$$") {
            Some(end) => {
                let content = &after[..end];
                out.push_str(&format!("{}{}", MATH_BLOCK_PREFIX, index));
                index += 1;
                latex_list.push(content.to_string());
                remaining = &after[end + 2..];
            }
            None => {
                // Unclosed `$$`: keep it literally.
                out.push_str("$$");
                remaining = after;
            }
        }
    }
    out.push_str(remaining);
    (out, latex_list)
}

/// Replaces every inline `$...$` (which cannot span a newline) with a
/// placeholder, returning the modified string and the LaTeX bodies in order.
fn extract_math_inlines(markdown: &str) -> (String, Vec<String>) {
    let mut out = String::new();
    let mut latex_list = Vec::new();
    let mut remaining = markdown;
    let mut index = 0usize;

    while let Some(start) = remaining.find('$') {
        out.push_str(&remaining[..start]);
        let after = &remaining[start + 1..];
        // The closing `$` must be on the same line as the opening one.
        let close = after.find('$').filter(|end| !after[..*end].contains('\n'));
        match close {
            Some(end) => {
                let content = &after[..end];
                out.push_str(&format!("{}{}", MATH_INLINE_PREFIX, index));
                index += 1;
                latex_list.push(content.to_string());
                remaining = &after[end + 1..];
            }
            None => {
                // Unclosed `$`: keep it literally.
                out.push('$');
                remaining = after;
            }
        }
    }
    out.push_str(remaining);
    (out, latex_list)
}

/// Replaces every `PREFIX<N>` placeholder with a KaTeX marker element whose
/// text content is the corresponding LaTeX body. `block` selects
/// `<div class="math block">` vs `<span class="math inline">`. The LaTeX is
/// inserted raw (not HTML-escaped) because the shared frontend post-processor
/// extracts it from the marker before any HTML parsing, so KaTeX receives the
/// unescaped source.
fn restore_math(html: String, latex_list: &[String], prefix: &str, block: bool) -> String {
    let mut out = html;
    for (i, latex) in latex_list.iter().enumerate() {
        let placeholder = format!("{}{}", prefix, i);
        let marker = if block {
            format!("<div class=\"math block\">{latex}</div>")
        } else {
            format!("<span class=\"math inline\">{latex}</span>")
        };
        // Replace only the first occurrence: placeholders appear in order 0, 1, 2...
        out = out.replacen(&placeholder, &marker, 1);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_heading() {
        let result = parse_markdown("# Hello World", None);
        assert_eq!(result.trim(), "<h1>Hello World</h1>");
    }

    #[test]
    fn test_bold() {
        let result = parse_markdown("**bold**", None);
        assert_eq!(result.trim(), "<p><strong>bold</strong></p>");
    }

    #[test]
    fn test_strikethrough() {
        // Strikethrough is not enabled by default, so this test drives that parser option.
        let result = parse_markdown("~~strike~~", None);
        assert_eq!(result.trim(), "<p><del>strike</del></p>");
    }

    #[test]
    fn test_table() {
        let md = "| A | B |\n|---|---|\n| 1 | 2 |";
        let result = parse_markdown(md, None);
        assert!(result.contains("<table>"));
        assert!(result.contains("<td>1</td>"));
    }

    #[test]
    fn test_tasklist() {
        let md = "- [ ] todo\n- [x] done";
        let result = parse_markdown(md, None);
        assert!(result.contains(r#"type="checkbox""#));
    }

    #[test]
    fn test_relative_image_resolves_against_document_folder() {
        let doc = if cfg!(windows) { r"C:\notes\today.md" } else { "/notes/today.md" };
        let result = parse_markdown("![cat](./img/cat.png)", Some(doc.to_string()));
        let expected = if cfg!(windows) {
            r#"src="http://asset.localhost/C%3A%5Cnotes%5Cimg%5Ccat.png""#
        } else {
            r#"src="asset://localhost/%2Fnotes%2Fimg%2Fcat.png""#
        };
        assert!(result.contains(expected), "{result}");
    }

    #[test]
    fn test_parent_segments_in_image_paths_are_resolved() {
        let doc = if cfg!(windows) { r"C:\notes\drafts\today.md" } else { "/notes/drafts/today.md" };
        let result = parse_markdown("![](../shared/a.png)", Some(doc.to_string()));
        assert!(result.contains("shared"), "{result}");
        assert!(!result.contains("drafts"), "{result}");
    }

    #[test]
    fn test_remote_and_data_images_are_left_alone() {
        let doc = Some("/notes/today.md".to_string());
        let remote = parse_markdown("![](https://example.com/a.png)", doc.clone());
        assert!(remote.contains(r#"src="https://example.com/a.png""#));
        let data = parse_markdown("![](data:image/png;base64,AAAA)", doc);
        assert!(data.contains(r#"src="data:image/png;base64,AAAA""#));
    }

    #[test]
    fn test_images_stay_relative_for_unsaved_documents() {
        let result = parse_markdown("![](./a.png)", None);
        assert!(result.contains(r#"src="./a.png""#));
    }

    #[test]
    fn test_encode_uri_component_matches_javascript() {
        assert_eq!(encode_uri_component("a b/c?d"), "a%20b%2Fc%3Fd");
        assert_eq!(encode_uri_component("é"), "%C3%A9");
    }

    #[test]
    fn test_fenced_code_keeps_its_language_class_for_highlighting() {
        let result = parse_markdown("```ts\nconst a = 1;\n```", None);
        assert!(result.contains(r#"<code class="language-ts">"#));
    }

    #[test]
    fn test_inline_math_emits_ka_tex_marker() {
        let result = parse_markdown("inline $E=mc^2$ here", None);
        assert!(result.contains(r#"<span class="math inline">E=mc^2</span>"#));
    }

    #[test]
    fn test_block_math_emits_ka_tex_marker() {
        let result = parse_markdown("x $$\nE=mc^2\n$$ y", None);
        assert!(result.contains(r#"<div class="math block">"#));
        assert!(result.contains("E=mc^2"));
    }

    #[test]
    fn test_unclosed_dollar_stays_literal() {
        let result = parse_markdown("price is $5 only", None);
        assert!(result.contains("<p>price is $5 only</p>"));
    }

    #[test]
    fn test_footnotes_render_with_links() {
        let result = parse_markdown("text [^1]\n\n[^1]: footnote here", None);
        assert!(result.contains("footnote-reference"));
        assert!(result.contains("footnote-definition"));
    }
}
