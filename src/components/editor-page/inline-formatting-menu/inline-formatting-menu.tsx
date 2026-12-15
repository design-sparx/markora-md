import { IconBold, IconHeading, IconItalic, IconLink, IconList, IconQuote, IconCode } from "@tabler/icons-react";
import { Toolbar, ToolbarButton } from "@/components/ui/toolbar";
import type { Icon } from "@/components/ui/icon";
import type { MarkdownToolbarAction } from "../../../features/editor/markdown-toolbar-actions";
import { FloatingPanel } from "../floating-panel";

interface InlineFormattingMenuProps {
  position: {
    top: number;
    left: number;
  };
  onSelect: (action: MarkdownToolbarAction) => void;
}

const actions: Array<{ label: string; action: MarkdownToolbarAction; icon: Icon }> = [
  { label: "Bold", action: "bold", icon: IconBold },
  { label: "Italic", action: "italic", icon: IconItalic },
  { label: "Link", action: "link", icon: IconLink },
  { label: "Heading", action: "heading", icon: IconHeading },
  { label: "Bullet list", action: "bulletList", icon: IconList },
  { label: "Quote", action: "quote", icon: IconQuote },
  { label: "Code block", action: "codeBlock", icon: IconCode },
];

export function InlineFormattingMenu({ position, onSelect }: InlineFormattingMenuProps) {
  return (
    <FloatingPanel position={position} className="p-1">
      <Toolbar aria-label="Inline formatting">
        {actions.map(({ label, action, icon: Icon }) => (
          <ToolbarButton
            key={action}
            aria-label={label}
            title={label}
            // Keep the text selection: pressing a button would otherwise move focus out of the editor.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onSelect(action)}
          >
            <Icon aria-hidden="true" />
          </ToolbarButton>
        ))}
      </Toolbar>
    </FloatingPanel>
  );
}
