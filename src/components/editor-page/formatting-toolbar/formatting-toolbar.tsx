import {
  IconBold,
  IconCheckbox,
  IconHeading,
  IconImageInPicture,
  IconItalic,
  IconLink,
  IconList,
  IconListTree,
  IconQuote,
  IconCode,
  IconStrikethrough,
  IconTable,
} from "@tabler/icons-react";
import { Fragment } from "react";
import { Toolbar, ToolbarButton, ToolbarSeparator } from "@/components/ui/toolbar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Icon } from "@/components/ui/icon";

interface FormattingToolbarProps {
  onHeading: () => void;
  onBold: () => void;
  onItalic: () => void;
  onStrike: () => void;
  onBulletList: () => void;
  onOrderedList: () => void;
  onTaskList: () => void;
  onQuote: () => void;
  onCodeBlock: () => void;
  onLink: () => void;
  onTable: () => void;
  onImage: () => void;
  disabled?: boolean;
}

interface ToolbarAction {
  label: string;
  icon: Icon;
  run: () => void;
}

export function FormattingToolbar({
  onHeading,
  onBold,
  onItalic,
  onStrike,
  onBulletList,
  onOrderedList,
  onTaskList,
  onQuote,
  onCodeBlock,
  onLink,
  onTable,
  onImage,
  disabled = false,
}: FormattingToolbarProps) {
  // Grouped by what they do to the text: structure, emphasis, lists, then blocks and media.
  const groups: ToolbarAction[][] = [
    [{ label: "Heading", icon: IconHeading, run: onHeading }],
    [
      { label: "Bold", icon: IconBold, run: onBold },
      { label: "Italic", icon: IconItalic, run: onItalic },
      { label: "Strikethrough", icon: IconStrikethrough, run: onStrike },
    ],
    [
      { label: "Bullet list", icon: IconList, run: onBulletList },
      { label: "Numbered list", icon: IconListTree, run: onOrderedList },
      { label: "Task list", icon: IconCheckbox, run: onTaskList },
    ],
    [
      { label: "Quote", icon: IconQuote, run: onQuote },
      { label: "Code block", icon: IconCode, run: onCodeBlock },
      { label: "Link", icon: IconLink, run: onLink },
      { label: "Table", icon: IconTable, run: onTable },
      { label: "Image", icon: IconImageInPicture, run: onImage },
    ],
  ];

  return (
    <Toolbar aria-label="Formatting" className="formatting-toolbar">
      {groups.map((group, index) => (
        <Fragment key={group[0].label}>
          {index > 0 ? <ToolbarSeparator /> : null}
          {group.map(({ label, icon: Icon, run }) => (
            <Tooltip key={label}>
              <TooltipTrigger asChild>
                <ToolbarButton aria-label={label} disabled={disabled} onClick={run}>
                  <Icon aria-hidden="true" />
                </ToolbarButton>
              </TooltipTrigger>
              <TooltipContent>{label}</TooltipContent>
            </Tooltip>
          ))}
        </Fragment>
      ))}
    </Toolbar>
  );
}
