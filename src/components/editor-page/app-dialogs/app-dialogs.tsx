import { Fragment } from "react";
import { IconStar } from "@tabler/icons-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ExternalLink, ExternalLinkButton } from "../../external-link";
import { GITHUB_FEEDBACK_URL, GITHUB_REPO_URL } from "../../../features/community/github-urls";
import { ShortcutKeys } from "../../shortcut-keys";
import { getModifierLabel } from "../../../features/shortcuts/modifier-label";
import type { PendingCloseRequest } from "../../../app/hooks";
import { PRIVACY_POLICY_URL, TERMS_URL } from "../../../features/legal/legal-urls";

interface AppDialogsProps {
  version: string;
  pendingCloseRequest: PendingCloseRequest;
  onCancelClose: () => void;
  onConfirmClose: () => void;
  /** Saves, then closes the window, carries on replacing the document or closes the other document. Offered only for those. */
  onSaveAndClose: () => void;
  shortcutsOpen: boolean;
  onShortcutsOpenChange: (open: boolean) => void;
  aboutOpen: boolean;
  onAboutOpenChange: (open: boolean) => void;
  releaseNotesOpen: boolean;
  onReleaseNotesOpenChange: (open: boolean) => void;
}

interface CloseDialogCopy {
  title: string;
  description: string;
  /** Spells out what the confirm button loses. Omitted where nothing is lost. */
  note?: string;
  confirmLabel: string;
  confirmVariant: "default" | "destructive";
  /** Whether a Save button is offered beside Cancel and the confirm button. */
  canSave: boolean;
}

const UNSAVED_DOCUMENT_COPY: CloseDialogCopy = {
  title: "Discard unsaved changes?",
  description: "This document has unsaved edits. Discard them and close the tab?",
  note: "Closing this tab will remove any unsaved changes in the current document.",
  confirmLabel: "Discard",
  confirmVariant: "destructive",
  canSave: false,
};

/** The wording for each kind of request. `single` is also what shows while the dialog fades out with none. */
function closeDialogCopy(request: PendingCloseRequest): CloseDialogCopy {
  switch (request?.type) {
    case "all":
      return {
        ...UNSAVED_DOCUMENT_COPY,
        description: "Some open documents have unsaved edits. Discard them and close every tab?",
        note: "Closing all tabs will remove any unsaved changes across your open documents.",
      };
    case "window":
      return {
        ...UNSAVED_DOCUMENT_COPY,
        title: "Save changes before closing?",
        description: "Some open documents have unsaved edits. Save them before closing Markora?",
        note: "Discarding closes Markora and removes any unsaved changes across your open documents.",
        canSave: true,
      };
    case "replace":
      return {
        ...UNSAVED_DOCUMENT_COPY,
        title: "Save changes before replacing?",
        description: "This document has unsaved edits. Save them before it is replaced?",
        note: "Discarding replaces this document and removes its unsaved changes.",
        canSave: true,
      };
    case "otherUnsaved":
      return {
        ...UNSAVED_DOCUMENT_COPY,
        title: "Save changes before closing?",
        description: "This document has unsaved edits. Save them before it is closed?",
        note: "Discarding closes this document and removes its unsaved changes.",
        canSave: true,
      };
    case "others": {
      const noun = request.count === 1 ? "document" : "documents";
      return {
        title: `Close ${request.count} other ${noun}?`,
        description:
          "Single-document mode keeps only the document you are editing. You will be asked about any with unsaved edits.",
        confirmLabel: `Close ${noun}`,
        confirmVariant: "default",
        canSave: false,
      };
    }
    default:
      return UNSAVED_DOCUMENT_COPY;
  }
}

/** The app's modal dialogs: discarding unsaved changes, keyboard shortcuts, About and release notes. */
export function AppDialogs({
  version,
  pendingCloseRequest,
  onCancelClose,
  onConfirmClose,
  onSaveAndClose,
  shortcutsOpen,
  onShortcutsOpenChange,
  aboutOpen,
  onAboutOpenChange,
  releaseNotesOpen,
  onReleaseNotesOpenChange,
}: AppDialogsProps) {
  const mod = getModifierLabel();
  const shortcuts: Array<[string, string[]]> = [
    ["Create a new document", [`${mod}+N`]],
    ["Open an existing file", [`${mod}+O`]],
    ["Save the current document", [`${mod}+S`]],
    ["Save As", [`${mod}+Shift+S`]],
    ["Open the command palette", [`${mod}+K`, `${mod}+Shift+P`]],
    ["Find in the document", [`${mod}+F`]],
    ["Find and replace", [`${mod}+H`]],
    ["Next tab", ["Ctrl+Tab"]],
    ["Previous tab", ["Ctrl+Shift+Tab"]],
  ];
  const copy = closeDialogCopy(pendingCloseRequest);

  return (
    <>
      {/* AlertDialog, not Dialog: it needs an explicit answer, and screen readers announce it as an alert. */}
      <AlertDialog
        open={pendingCloseRequest !== null}
        onOpenChange={(open) => {
          if (!open) onCancelClose();
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{copy.title}</AlertDialogTitle>
            <AlertDialogDescription>{copy.description}</AlertDialogDescription>
          </AlertDialogHeader>
          {copy.note ? <p className="text-sm text-muted-foreground">{copy.note}</p> : null}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            {/* preventDefault stops Radix closing the dialog itself (which would also report a cancel);
                confirming clears the request in the parent, and that closes it. */}
            <AlertDialogAction
              className={buttonVariants({ variant: copy.confirmVariant })}
              onClick={(event) => {
                event.preventDefault();
                onConfirmClose();
              }}
            >
              {copy.confirmLabel}
            </AlertDialogAction>
            {copy.canSave ? (
              <AlertDialogAction
                onClick={(event) => {
                  event.preventDefault();
                  onSaveAndClose();
                }}
              >
                Save
              </AlertDialogAction>
            ) : null}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={shortcutsOpen} onOpenChange={onShortcutsOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Keyboard Shortcuts</DialogTitle>
            <DialogDescription>Quick shortcuts for the current editor workflow.</DialogDescription>
          </DialogHeader>
          <dl className="divide-y text-sm">
            {shortcuts.map(([action, keys]) => (
              <div key={action} className="flex items-center justify-between py-2">
                <dt>{action}</dt>
                <dd className="flex items-center gap-2">
                  {keys.map((key, index) => (
                    <Fragment key={key}>
                      {index > 0 ? <span className="text-xs text-muted-foreground">or</span> : null}
                      <ShortcutKeys shortcut={key} />
                    </Fragment>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Close</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={aboutOpen} onOpenChange={onAboutOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>About Markora</DialogTitle>
            <DialogDescription>A desktop-first markdown editor built with Tauri, React, and CodeMirror.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-start gap-2 text-sm">
            <p>Version {version}</p>
            <p className="text-muted-foreground">
              Markora keeps writing and reading in dedicated modes for a focused markdown workflow.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <ExternalLinkButton href={GITHUB_REPO_URL} variant="default">
                <IconStar aria-hidden="true" />
                Star on GitHub
              </ExternalLinkButton>
              <ExternalLinkButton href={GITHUB_FEEDBACK_URL}>Send feedback</ExternalLinkButton>
            </div>
            <div className="flex gap-4">
              <ExternalLink href={PRIVACY_POLICY_URL}>Privacy Policy</ExternalLink>
              <ExternalLink href={TERMS_URL}>Terms of Use</ExternalLink>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Close</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={releaseNotesOpen} onOpenChange={onReleaseNotesOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Release Notes</DialogTitle>
            <DialogDescription>{`Version ${version}`}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-start gap-2 text-sm">
            <p>Release notes are available on the releases page.</p>
            <ExternalLink href="https://design-sparx.github.io/markora-md/versions">View all releases</ExternalLink>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Close</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
