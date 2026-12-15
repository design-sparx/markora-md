import { useState } from "react";
import { IconPlus, IconRotate, IconDownload, IconTrash, IconX } from "@tabler/icons-react"
import type { Snippet } from "../../features/settings/settings-schema";
import { useSettingsStore } from "../../features/settings/settings-store";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";

interface SnippetsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function newSnippetId() {
  return `snippet.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/** Manages the user's snippet library: add, edit, delete snippets insertable from the slash menu and palette. */
export function SnippetsDialog({ open, onOpenChange }: SnippetsDialogProps) {
  const { settings, addSnippet, updateSnippet, deleteSnippet } = useSettingsStore.getState();
  const snippets = settings.authoring.snippets;
  const [mode, setMode] = useState<"list" | "form">("list");
  const [editing, setEditing] = useState<Snippet | null>(null);
  const [draft, setDraft] = useState<{ label: string; content: string; keywords: string }>({
    label: "",
    content: "",
    keywords: "",
  });

  const startAdd = () => {
    setDraft({ label: "", content: "", keywords: "" });
    setEditing(null);
    setMode("form");
  };

  const startEdit = (snippet: Snippet) => {
    setDraft({
      label: snippet.label,
      content: snippet.content,
      keywords: snippet.keywords.join(", "),
    });
    setEditing(snippet);
    setMode("form");
  };

  const save = () => {
    const keywords = draft.keywords
      .split(",")
      .map((keyword) => keyword.trim())
      .filter((keyword) => keyword.length > 0);
    const snippet: Snippet = {
      id: editing?.id ?? newSnippetId(),
      label: draft.label.trim(),
      content: draft.content,
      keywords,
    };

    if (editing) {
      updateSnippet(editing.id, snippet);
    } else {
      addSnippet(snippet);
    }
    setMode("list");
    setEditing(null);
  };

  const remove = (id: string) => {
    if (!window.confirm("Delete this snippet?")) return;
    deleteSnippet(id);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (!next) setMode("list");
      onOpenChange(next);
    }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <IconPlus aria-hidden="true" />
          Snippets
        </Button>
      </DialogTrigger>

      {mode === "list" ? (
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Snippets</DialogTitle>
            <DialogDescription>
              Reusable blocks inserted with{" "}
              <span className="font-mono">/</span>{" "}
              in the editor or from the command palette.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            {snippets.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No snippets yet. Add one to insert it from the editor.
              </p>
            ) : (
              <div className="border border-border rounded-lg p-2">
                {snippets.map((snippet) => (
                  <div
                    key={snippet.id}
                    className="flex items-center gap-2 rounded-md p-2 hover:bg-accent/50 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium">{snippet.label}</div>
                      <div className="text-xs text-muted-foreground truncate">
                        {snippet.keywords.join(", ")}
                      </div>
                      <div className="text-xs text-muted-foreground mt-1 truncate">
                        "{snippet.content.slice(0, 80)}{snippet.content.length > 80 ? "…" : ""}"
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => startEdit(snippet)}
                        aria-label={`Edit snippet ${snippet.label}`}
                      >
                        <IconRotate aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => remove(snippet.id)}
                        aria-label={`Delete snippet ${snippet.label}`}
                      >
                        <IconTrash aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={startAdd}>
              <IconPlus aria-hidden="true" />
              Add snippet
            </Button>
          </DialogFooter>
        </DialogContent>
      ) : (
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit snippet" : "Add snippet"}</DialogTitle>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="snippet-label">Label</FieldLabel>
            <Input
              id="snippet-label"
              value={draft.label}
              onChange={(event) => setDraft({ ...draft, label: event.target.value })}
              placeholder="e.g. Signature"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="snippet-content">Content</FieldLabel>
            <Textarea
              id="snippet-content"
              value={draft.content}
              onChange={(event) => setDraft({ ...draft, content: event.target.value })}
              className="min-h-48 font-mono"
              placeholder="The text inserted when the snippet is chosen."
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="snippet-keywords">Keywords</FieldLabel>
            <Input
              id="snippet-keywords"
              value={draft.keywords}
              onChange={(event) => setDraft({ ...draft, keywords: event.target.value })}
              placeholder="e.g. sign off, closing, regards"
            />
            <p className="text-xs text-muted-foreground">
              Comma-separated words that surface this snippet when typing{" "}
              <span className="font-mono">/</span>.
            </p>
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setMode("list")}>
              <IconX aria-hidden="true" />
              Cancel
            </Button>
            <Button onClick={save}>
              <IconDownload aria-hidden="true" />
              {editing ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
