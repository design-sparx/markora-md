import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IconTypography, IconSquare, IconRegex, IconX } from "@tabler/icons-react"
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Toggle } from "@/components/ui/toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { getFileAdapter } from "@/platform/files";
import { useDocumentStore } from "@/store/document";
import {
  defaultWorkspaceFindOptions,
  replaceInContent,
  searchWorkspace,
  type WorkspaceFindOptions,
  type WorkspaceSearchMatch,
  type WorkspaceSearchResult,
} from "@/features/workspace/workspace-search";

export interface WorkspaceSearchProps {
  onClose: () => void;
}

function optionToggle(
  label: string,
  pressed: boolean,
  onPressedChange: (pressed: boolean) => void,
  icon: React.ReactNode,
) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Toggle size="sm" aria-label={label} pressed={pressed} onPressedChange={onPressedChange} className="size-6 min-w-6 px-0">
          {icon}
        </Toggle>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function WorkspaceSearch({ onClose }: WorkspaceSearchProps) {
  const store = useDocumentStore();
  const projects = useDocumentStore((state) => state.projects);
  const fileAdapter = getFileAdapter();
  const searchInput = useRef<HTMLInputElement>(null);

  const [options, setOptions] = useState<WorkspaceFindOptions>({ ...defaultWorkspaceFindOptions });
  const [showReplace, setShowReplace] = useState(false);
  const [results, setResults] = useState<WorkspaceSearchResult[]>([]);

  const documents = useMemo(() => projects.flatMap((project) => project.documents), [projects]);

  const update = (changes: Partial<WorkspaceFindOptions>) => {
    const next = { ...options, ...changes };
    setOptions(next);
    void runSearch(next);
  };

  const runSearch = useCallback(
    (nextOptions: WorkspaceFindOptions) => {
      setResults(searchWorkspace(documents, nextOptions));
    },
    [documents],
  );

  useEffect(() => {
    runSearch(options);
    searchInput.current?.focus();
  }, [runSearch, options]);

  const allDocuments = useCallback(() => {
    return useDocumentStore.getState().projects.flatMap((project) => project.documents);
  }, []);

  const replaceDocument = useCallback(
    (documentId: string) => {
      const document = allDocuments().find((document) => document.id === documentId);
      if (!document) return;

      const { newContent, count } = replaceInContent(document.content, options);
      if (count === 0) return;

      store.setDocumentContent(documentId, newContent);

      const done = (label: string) => {
        setResults(searchWorkspace(allDocuments(), options));
        toast(`Replaced ${count} match(es) in ${label}`);
      };

      if (document.filePath) {
        const filePath = document.filePath;
        void fileAdapter
          .writeFile(filePath, newContent)
          .then(() => {
            store.setDocumentClean(documentId);
            done(filePath.split(/[/\\]/).pop() ?? filePath);
          })
          .catch((error) => {
            toast.error(`Failed to save ${filePath}: ${error instanceof Error ? error.message : String(error)}`);
          });
      } else {
        done("Untitled");
      }
    },
    [allDocuments, options, store, fileAdapter],
  );

  const replaceAllDocuments = useCallback(() => {
    let totalFiles = 0;
    let totalMatches = 0;
    const writes: Array<Promise<void>> = [];

    for (const result of results) {
      const document = allDocuments().find((document) => document.id === result.documentId);
      if (!document) continue;

      const { newContent, count } = replaceInContent(document.content, options);
      if (count === 0) continue;

      store.setDocumentContent(document.id, newContent);

      if (document.filePath) {
        const filePath = document.filePath;
        writes.push(
          fileAdapter
            .writeFile(filePath, newContent)
            .then(() => {
              store.setDocumentClean(document.id);
              totalFiles++;
              totalMatches += count;
            })
            .catch((error) => {
              toast.error(`Failed to save ${filePath}: ${error instanceof Error ? error.message : String(error)}`);
            }),
        );
      } else {
        totalFiles++;
        totalMatches += count;
      }
    }

    Promise.all(writes).then(() => {
      setResults(searchWorkspace(allDocuments(), options));
      toast(`Replaced ${totalMatches} match(es) across ${totalFiles} file(s)`);
    });
  }, [allDocuments, options, results, store, fileAdapter]);

  const hasSearch = options.search.length > 0;
  const totalMatches = results.reduce((sum, result) => sum + result.matchCount, 0);
  const replaceDisabled = !hasSearch || totalMatches === 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Workspace search"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
      className="fixed top-0 right-0 z-50 h-full w-[min(44rem,92%)] border-l border-bg p-4 bg-background text-foreground shadow-2xl flex flex-col overflow-hidden"
    >
      <div className="flex items-center gap-2 shrink-0">
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Close workspace search" onClick={onClose}>
          <IconX aria-hidden="true" />
        </Button>
        <h2 className="text-base font-semibold">Workspace search</h2>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2 overflow-y-auto">
        <div className="flex items-center gap-1">
          <InputGroup className="h-9 min-w-0 flex-1">
            <InputGroupInput
              ref={searchInput}
              value={options.search}
              onChange={(event) => update({ search: event.target.value })}
              placeholder="Search across all open documents…"
              aria-label="Search"
              spellCheck={false}
              className="h-full"
            />
            <InputGroupAddon align="inline-end" className="gap-0.5">
              {optionToggle("Match case", options.caseSensitive, (caseSensitive) => update({ caseSensitive }), (
                <IconTypography aria-hidden="true" />
              ))}
              {optionToggle("Match whole word", options.wholeWord, (wholeWord) => update({ wholeWord }), (
                <IconSquare aria-hidden="true" />
              ))}
              {optionToggle("Use regular expression", options.regexp, (regexp) => update({ regexp }), (
                <IconRegex aria-hidden="true" />
              ))}
            </InputGroupAddon>
          </InputGroup>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Close workspace search" onClick={onClose}>
          <IconX aria-hidden="true" />
        </Button>
        </div>

        <div className="text-xs text-muted-foreground shrink-0">
          {results.length === 0
            ? hasSearch
              ? "No matching documents"
              : `Searching across ${documents.length} document(s)`
            : `${totalMatches} match(es) across ${results.length} document(s)`}
        </div>

        {showReplace ? (
          <div className="flex items-center gap-1 shrink-0">
            <InputGroup className="h-9 min-w-0 flex-1">
              <InputGroupInput
                value={options.replace}
                onChange={(event) => update({ replace: event.target.value })}
                placeholder="Replace"
                aria-label="Replace"
                spellCheck={false}
                className="h-full"
              />
              <Button type="button" variant="outline" size="sm" disabled={replaceDisabled} onClick={replaceAllDocuments}>
                Replace all
              </Button>
            </InputGroup>
          </div>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col gap-1 min-h-[12rem]">
          {results.length === 0 ? (
            <div className="flex min-w-0 flex-1 items-center justify-center text-sm text-muted-foreground">
              {hasSearch ? "No matching documents" : "Type to search across all open documents"}
            </div>
          ) : (
            <div className="min-w-0 flex-1 overflow-y-auto">
              {results.map((result) => {
                return (
                  <div key={result.documentId} className="border border-bg rounded-lg p-2 mb-1">
                    <div className="flex items-center gap-2 shrink-0 mb-1">
                      <span className="text-sm font-medium text-muted-foreground">{result.fileName}</span>
                      {result.filePath && (
                        <span className="text-xs text-muted-foreground truncate">{result.filePath}</span>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="ml-auto shrink-0"
                        disabled={replaceDisabled}
                        onClick={() => replaceDocument(result.documentId)}
                        aria-label={`Replace all matches in ${result.fileName}`}
                      >
                        Replace in file
                      </Button>
                    </div>
                    <div className="space-y-1">
                      {result.matches.map((match) => renderMatch(match))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {showReplace && totalMatches > 0 && (
          <div className="flex justify-end shrink-0 pt-2">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={replaceDisabled}
              onClick={replaceAllDocuments}
            >
              Replace all {totalMatches} match(es)
            </Button>
          </div>
        )}
      </div>

      <div className="shrink-0 flex items-center justify-end gap-2 p-2 border-t border-bg">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Show replace"
          onClick={() => setShowReplace(true)}
        >
          Replace
        </Button>
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Close workspace search" onClick={onClose}>
            <IconX aria-hidden="true" />
          </Button>
        </div>
    </div>
  );

  function renderMatch(match: WorkspaceSearchMatch) {
    const start = match.from - match.lineFrom;
    const end = start + (match.to - match.from);
    const before = match.lineText.slice(0, start);
    const inside = match.lineText.slice(start, end);
    const after = match.lineText.slice(end);

    return (
      <button
        type="button"
        key={match.from}
        className="w-full text-left p-1.5 rounded hover:bg-accent text-sm transition-colors"
        onClick={() => {
          store.selectDocument(match.documentId);
          onClose();
        }}
        aria-label={`Line ${match.line}: ${inside}`}
      >
        <span className="inline-block w-8 text-xs text-muted-foreground tabular-nums">{match.line}</span>
        <span className="ml-1 whitespace-pre-wrap">
          {before}
          <mark className="bg-primary text-primary-foreground px-0.5 rounded">{inside}</mark>
          {after}
        </span>
      </button>
    );
  }
}
