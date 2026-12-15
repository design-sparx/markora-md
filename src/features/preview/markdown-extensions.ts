const MATH_BLOCK = /<div class="math block"(?:[^>]*)>([\s\S]*?)<\/div>/g;
const MATH_INLINE = /<span class="math inline"(?:[^>]*)>([\s\S]*?)<\/span>/g;
const HAS_BLOCK_MATH = /<div class="math block"/;
const HAS_INLINE_MATH = /<span class="math inline"/;

const CALLOUT_START = /^\[!(\w+)\]([^\n]*)/;

/**
 * Post-processes rendered markdown HTML for the extensions shared between both
 * platforms. Operates on an HTML string (not yet inserted into the DOM):
 *
 * - Math (KaTeX): `$$...$$` blocks and `$...$` inline, emitted as
 *   `<div class="math block">` / `<span class="math inline">` markers by the
 *   web marked extension or the desktop Rust parser.
 * - Callouts: `> [!TYPE] title` blockquotes.
 * - Footnotes: `[^n]` references rendered as links to their definitions.
 * - Mermaid: `pre > code.language-mermaid` blocks are converted to
 *   `<div class="mermaid">` containers so `initMermaid(container)` can render
 *   them after the HTML is inserted into the DOM.
 *
 * KaTeX and mermaid are heavy libraries, so they are loaded dynamically to avoid
 * bloating the main bundle for documents that don't use math or diagrams.
 */
export async function postProcessMarkdownExtensions(html: string): Promise<string> {
  html = await renderMath(html);
  html = renderCallouts(html);
  html = renderFootnotes(html);
  html = convertMermaidBlocks(html);
  return html;
}

/** Converts KaTeX-marked spans/divs into rendered math. */
async function renderMath(html: string): Promise<string> {
  HAS_BLOCK_MATH.lastIndex = 0;
  HAS_INLINE_MATH.lastIndex = 0;
  if (!HAS_BLOCK_MATH.test(html) && !HAS_INLINE_MATH.test(html)) return html;
  const { default: katex } = await import("katex");

  // Reset lastIndex on the global regexes before replace, since test() mutated it.
  MATH_BLOCK.lastIndex = 0;
  MATH_INLINE.lastIndex = 0;

  html = html.replace(MATH_BLOCK, (_match, latex) => {
    try {
      return `<div class="math block">${katexToHtml(katex, latex, true)}</div>`;
    } catch {
      return `<div class="math block math-error" title="Invalid KaTeX">${escapeHtml(latex)}</div>`;
    }
  });

  html = html.replace(MATH_INLINE, (_match, latex) => {
    try {
      return `<span class="math inline">${katexToHtml(katex, latex, false)}</span>`;
    } catch {
      return `<span class="math inline math-error" title="Invalid KaTeX">${escapeHtml(latex)}</span>`;
    }
  });

  return html;
}

function katexToHtml(
  katex: { renderToString: (tex: string, options?: any) => string },
  latex: string,
  displayMode: boolean,
): string {
  return katex.renderToString(latex, {
    displayMode,
    throwOnError: false,
    output: "html",
  });
}

/** Renders callout blockquotes: `> [!TYPE] title` ... `>`. */
function renderCallouts(html: string): string {
  const document = new DOMParser().parseFromString(html, "text/html");

  for (const blockquote of document.querySelectorAll("blockquote")) {
    // The marker line is the first child whose text starts with `[!TYPE] title`.
    let markerNode: Node | null = null;
    let markerText = "";
    for (const child of blockquote.childNodes) {
      const t = child.textContent ?? "";
      if (CALLOUT_START.exec(t)) {
        markerNode = child;
        markerText = t;
        break;
      }
    }
    if (!markerNode) continue;

    const type = markerText.match(CALLOUT_START)?.[1] ?? "";
    const title = markerText.match(CALLOUT_START)?.[2].trim() ?? "";

    blockquote.classList.add("callout", `callout-${type}`);
    blockquote.setAttribute("data-callout-type", type);

    // Drop the marker portion from the marker node (remove the node if it becomes empty).
    const rest = markerText.replace(CALLOUT_START, "").trimStart();
    if (markerNode.nodeType === Node.TEXT_NODE) {
      markerNode.textContent = rest;
    } else if (markerNode.nodeType === Node.ELEMENT_NODE) {
      const element = markerNode as Element;
      if (rest) {
        element.textContent = rest;
      } else {
        element.remove();
      }
    }

    if (title) {
      const titleEl = document.createElement("div");
      titleEl.className = "callout-title";
      titleEl.textContent = title;
      blockquote.insertBefore(titleEl, blockquote.firstChild);
    }
  }

  return document.body.innerHTML;
}

/** Renders footnote references `[^n]` as links to `[^n]:` definitions.
 *
 * Handles both markup styles:
 * - Web (marked extension): `a.footnote-ref[href="#fn-n"]` + `[id^='fn-']` defs.
 * - Desktop (pulldown-cmark): `sup.footnote-reference > a[href="#fn1"]` +
 *   `[id^='fn']` defs.
 */
function renderFootnotes(html: string): string {
  const document = new DOMParser().parseFromString(html, "text/html");

  const footnoteDefs = new Map<string, Element>();
  for (const el of document.querySelectorAll("[id^='fn']")) {
    const id = el.id;
    if (id) footnoteDefs.set(id, el);
  }

  for (const ref of document.querySelectorAll("a.footnote-ref, sup.footnote-reference > a")) {
    const id = ref.getAttribute("href")?.slice(1);
    if (!id || !footnoteDefs.has(id)) continue;
    ref.classList.add("footnote-ref");
    ref.setAttribute("aria-describedby", id);
  }

  return document.body.innerHTML;
}

/** Initialises mermaid diagrams inside `container` (called after HTML insertion). */
export async function initMermaid(container: HTMLElement): Promise<void> {
  const blocks = container.querySelectorAll(".mermaid") as unknown as NodeListOf<HTMLElement>;
  if (blocks.length === 0) return;
  const mermaid = (await import("mermaid")).default;
  await mermaid.init({ startOnLoad: false }, blocks);
}

/** Converts `pre > code.language-mermaid` fenced blocks into `<div class="mermaid">`
 * containers that mermaid can render. Runs on the HTML string before insertion. */
function convertMermaidBlocks(html: string): string {
  const document = new DOMParser().parseFromString(html, "text/html");

  for (const code of document.querySelectorAll("pre > code.language-mermaid")) {
    const source = code.textContent ?? "";
    const div = document.createElement("div");
    div.className = "mermaid";
    div.textContent = source;
    code.parentElement?.replaceWith(div);
  }

  return document.body.innerHTML;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
