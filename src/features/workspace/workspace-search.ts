import { EditorState } from "@codemirror/state";
import { SearchQuery } from "@codemirror/search";
import type { DocumentTab } from "../../store/document/types";

/** How many matches to report per document, so one huge file can't stall the search. */
export const WORKSPACE_MATCH_LIMIT = 2000;

/** What the user typed into the workspace search bar. */
export interface WorkspaceFindOptions {
  search: string;
  replace: string;
  caseSensitive: boolean;
  wholeWord: boolean;
  regexp: boolean;
}

export const defaultWorkspaceFindOptions: WorkspaceFindOptions = {
  search: "",
  replace: "",
  caseSensitive: false,
  wholeWord: false,
  regexp: false,
};

export interface WorkspaceSearchMatch {
  documentId: string;
  /** 1-based line number the match starts on. */
  line: number;
  /** Character offset within the document where this line starts. */
  lineFrom: number;
  /** The full line of text the match appears in. */
  lineText: string;
  /** Character offsets of the match within the document. */
  from: number;
  to: number;
  /** The matched text. */
  matchText: string;
}

export interface WorkspaceSearchResult {
  documentId: string;
  filePath: string | null;
  /** Derived display name (file name, or "Untitled"). */
  fileName: string;
  matchCount: number;
  matches: WorkspaceSearchMatch[];
}

function fileNameOf(document: DocumentTab): string {
  if (document.filePath) {
    const parts = document.filePath.split(/[/\\]/);
    return parts[parts.length - 1] || document.filePath;
  }
  return "Untitled";
}

function buildQuery(options: WorkspaceFindOptions) {
  return new SearchQuery({
    search: options.search,
    replace: options.replace,
    caseSensitive: options.caseSensitive,
    wholeWord: options.wholeWord,
    regexp: options.regexp,
  });
}

/** Runs the query against every document, returning one result per document that has matches. */
export function searchWorkspace(documents: DocumentTab[], options: WorkspaceFindOptions): WorkspaceSearchResult[] {
  const query = buildQuery(options);
  const results: WorkspaceSearchResult[] = [];
  if (!options.search || !query.valid) return results;

  for (const document of documents) {
    const state = EditorState.create({ doc: document.content });
    const cursor = query.getCursor(state);
    const matches: WorkspaceSearchMatch[] = [];

    for (let step = cursor.next(); !step.done && matches.length < WORKSPACE_MATCH_LIMIT; step = cursor.next()) {
      const { from, to } = step.value;
      const line = state.doc.lineAt(from);
      matches.push({
        documentId: document.id,
        line: line.number,
        lineFrom: line.from,
        lineText: line.text,
        from,
        to,
        matchText: document.content.slice(from, to),
      });
    }

    if (matches.length > 0) {
      results.push({
        documentId: document.id,
        filePath: document.filePath,
        fileName: fileNameOf(document),
        matchCount: matches.length,
        matches,
      });
    }
  }

  return results;
}

/** Replaces every match in `content` with `options.replace` (applied literally) and reports how many. */
export function replaceInContent(
  content: string,
  options: WorkspaceFindOptions,
): { newContent: string; count: number } {
  if (!options.search) return { newContent: content, count: 0 };

  const query = buildQuery(options);
  if (!query.valid) return { newContent: content, count: 0 };

  const state = EditorState.create({ doc: content });
  const cursor = query.getCursor(state);
  const matches: Array<{ from: number; to: number }> = [];

  for (
    let step = cursor.next();
    !step.done && matches.length < WORKSPACE_MATCH_LIMIT;
    step = cursor.next()
  ) {
    matches.push(step.value);
  }

  if (matches.length === 0) return { newContent: content, count: 0 };

  // Walk backwards so earlier replacements don't shift the offsets of later ones.
  let next = content;
  for (let i = matches.length - 1; i >= 0; i--) {
    const { from, to } = matches[i];
    next = next.slice(0, from) + options.replace + next.slice(to);
  }

  return { newContent: next, count: matches.length };
}
