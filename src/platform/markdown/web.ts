import type { MarkdownAdapter } from "./types";
import { marked } from "marked";

marked.setOptions({
  async: false,
  gfm: true,
  breaks: false,
});

/** `$$...$$` blocks -> `<div class="math block">` markers. */
const MATH_BLOCK_EXTENSION = {
  name: "mathBlock",
  level: "block" as const,
  start(src: string) {
    return src.indexOf("$$");
  },
  tokenizer(src: string) {
    const match = /^\$\$([\s\S]*?)\$\$/.exec(src);
    if (!match) return undefined;
    return { type: "mathBlock", raw: match[0], text: match[1] };
  },
  renderer(token: { text: string }) {
    return `<div class="math block">${token.text}</div>`;
  },
};

/** `$...$` inline -> `<span class="math inline">` markers. */
const MATH_INLINE_EXTENSION = {
  name: "mathInline",
  level: "inline" as const,
  start(src: string) {
    return src.indexOf("$");
  },
  tokenizer(src: string) {
    const match = /^\$([^$\n]+?)\$/.exec(src);
    if (!match) return undefined;
    return {
      type: "mathInline",
      raw: match[0],
      text: match[1],
    };
  },
  renderer(token: { text: string }) {
    return `<span class="math inline">${token.text}</span>`;
  },
};

/** `[^n]` inline references -> `<a class="footnote-ref" href="#fn-n">`. */
const FOOTNOTE_REF_EXTENSION = {
  name: "footnoteRef",
  level: "inline" as const,
  start(src: string) {
    return src.indexOf("[^");
  },
  tokenizer(src: string) {
    const match = /^\[\^([^\]]+)\]/.exec(src);
    if (!match) return undefined;
    return {
      type: "footnoteRef",
      raw: match[0],
      id: match[1],
    };
  },
  renderer(token: { id: string }) {
    const id = `fn-${token.id}`;
    return `<a class="footnote-ref" href="#${id}">[^${token.id}]</a>`;
  },
};

/** `[^n]: definition` block -> `<div class="footnote-def" id="fn-n">`. */
const FOOTNOTE_DEF_EXTENSION = {
  name: "footnoteDef",
  level: "block" as const,
  start(src: string) {
    return src.indexOf("[^");
  },
  tokenizer(src: string) {
    const match = /^\[\^([^\]]+)\]:[ \t]*([^\n]*)/.exec(src);
    if (!match) return undefined;
    return {
      type: "footnoteDef",
      raw: match[0],
      id: match[1],
      text: match[2],
    };
  },
  renderer(token: { id: string; text: string }) {
    return `<div class="footnote-def" id="fn-${token.id}">${token.text}</div>`;
  },
};

marked.use({
  extensions: [
    MATH_BLOCK_EXTENSION,
    MATH_INLINE_EXTENSION,
    FOOTNOTE_REF_EXTENSION,
    FOOTNOTE_DEF_EXTENSION,
  ],
});

export const webMarkdownAdapter: MarkdownAdapter = {
  async render(markdown) {
    return marked.parse(markdown);
  },
};
