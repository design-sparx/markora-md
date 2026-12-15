import {
  IconArrowDown,
  IconBook,
  IconBold,
  IconBug,
  IconCheckbox,
  IconCompass,
  IconClipboard,
  IconCode,
  IconCommand,
  IconCopy,
  IconDownload,
  IconFileCode2,
  IconFile,
  IconFilePlus,
  IconFileText,
  IconFolderOpen,
  IconHeading,
  IconHistory,
  IconImageInPicture,
  IconItalic,
  IconKeyboard,
  IconLink,
  IconList,
  IconLoader,
  IconLayout,
  IconNumber,
  IconPalette,
  IconPower,
  IconPrinter,
  IconQuote,
  IconRefresh,
  IconReplace,
  IconRotate,
  IconScissors,
  IconSearch,
  IconSettings2,
  IconStar,
  IconStrikethrough,
  IconSunMoon,
  IconTable,
  IconTag,
  IconTypeface,
  IconUser,
  IconZoomIn,
  IconZoomOut,
  IconX,
} from "@tabler/icons-react";
import type { Icon } from "@/components/ui/icon";

/** The icon shown beside a command in the menus, by command id. Checkable commands show a check instead. */
export const COMMAND_ICONS: Record<string, Icon> = {
  "file.new": IconFilePlus,
  "file.open": IconFolderOpen,
  // Tabler 3.58 has no IconSave; IconDownload (arrow into tray) is the closest save-to-disk glyph.
  "file.save": IconDownload,
  "file.save-as": IconFile,
  "file.export-html": IconFileCode2,
  "file.export-pdf": IconPrinter,
  "file.close": IconX,
  "app.settings": IconSettings2,
  "edit.undo": IconHistory, // undo = step back in history
  "edit.redo": IconRotate, // redo = rotate forward; distinct from undo
  "edit.cut": IconScissors,
  "edit.copy": IconCopy,
  "edit.paste": IconClipboard,
  "edit.select-all": IconTypeface,
  "edit.find": IconSearch,
  "edit.replace": IconReplace,
  "format.bold": IconBold,
  "format.italic": IconItalic,
  "format.strikethrough": IconStrikethrough,
  "format.link": IconLink,
  "format.heading": IconHeading,
  "format.bulletList": IconList,
  "format.orderedList": IconNumber, // # glyph = numbered list (Tabler lacks IconListOrdered)
  "format.taskList": IconCheckbox, // checkbox glyph, distinct from bullet list
  "format.quote": IconQuote,
  "format.codeBlock": IconCode,
  "format.table": IconTable,
  "format.image": IconImageInPicture, // Tabler lacks IconImage; closest image-like glyph
  "view.zoom-in": IconZoomIn,
  "view.zoom-out": IconZoomOut,
  "view.zoom-reset": IconRefresh, // distinct from redo
  "app.palette": IconCommand,
  "help.tour": IconCompass,
  "help.shortcuts": IconKeyboard, // keyboard = shortcuts
  "help.release-notes": IconBook,
  "help.docs": IconFileText, // document text = docs
  "help.report-issue": IconBug,
  "help.star": IconStar,
  "help.releases": IconTag,
  "help.about": IconUser, // user = about
  "help.check-for-updates": IconRefresh,
  "help.update-available": IconArrowDown,
  "help.update-downloading": IconLoader,
  "help.update-restart": IconPower, // power button = restart
};

/** The icon on a submenu's trigger, by its label. */
export const SUBMENU_ICONS: Record<string, Icon> = {
  Export: IconDownload,
  List: IconList,
  Mode: IconLayout,
  Theme: IconSunMoon,
  "Color Scheme": IconPalette,
};
