/**
 * Lucide → Tabler icon name map.
 *
 * Used by the lucide → Tabler migration (issue #92). Keys are the Lucide icon
 * names imported across the app; values are the matching Tabler icon export names
 * (without the `Icon` prefix, e.g. "Bold" → `IconBold`).
 *
 * Icons with no exact Tabler match are mapped to the closest glyph and flagged
 * with a `//` note. Verify those visually at 14–16px when the corresponding
 * migration phase is implemented (per issue #92).
 */
export const LUCIDE_TO_TABLER: Record<string, string> = {
  // Core / formatting toolbar
  ArrowDown: "ArrowDown",
  ArrowLeft: "ArrowLeft",
  ArrowUp: "ArrowUp",
  Bold: "Bold",
  BookOpen: "BookOpen",
  Check: "Check",
  ChevronDown: "ChevronDown",
  ChevronRight: "ChevronRight",
  ChevronUp: "ChevronUp",
  Circle: "Circle",
  CircleAlert: "AlertCircle",
  Clock: "Clock",
  Columns2: "Columns2",
  Copy: "Copy",
  Download: "Download",
  Eye: "Eye",
  FilePlus2: "FilePlus",
  FolderOpen: "FolderOpen",
  GripVertical: "GripVertical",
  Heading: "Heading",
  Heading1: "Heading", // no IconHeading1; closest is IconHeading
  Italic: "Italic",
  Link2: "Link",
  List: "List",
  ListOrdered: "ListOrdered",
  ListTree: "ListTree",
  Loader2: "Loader",
  Minus: "Minus",
  Moon: "Moon",
  Palette: "Palette",
  PenSquare: "Pen", // no IconPenSquare; closest is IconPen (verify)
  PencilLine: "Pencil",
  Plus: "Plus",
  Quote: "Quote",
  Regex: "Regex",
  RotateCcw: "Rotate", // no IconRotateCcw; closest is IconRotate
  Save: "Save",
  Search: "Search",
  Square: "Square",
  SquareCode: "Code",
  Star: "Star",
  Sun: "Sun",
  TriangleAlert: "AlertTriangle",
  WholeWord: "Square", // no IconWholeWord; closest filled shape (verify)
  X: "X",

  // Top bar / commands
  ArrowDownToLine: "ArrowDown", // no exact Tabler match; closest is IconArrowDown
  Bug: "Bug",
  CircleHelp: "CircleHelp", // verify exists
  Compass: "Compass",
  Clipboard: "Clipboard",
  Code: "Code",
  Command: "Command",
  FileCode2: "FileCode2",
  FileOutput: "File", // no IconFileOutput; closest is IconFile
  Image: "Image", // Tabler 3.58 has no plain IconImage; closest image-like glyph to verify
  Info: "Info",
  LifeBuoy: "LifeBuoy", // verify exists
  Link: "Link",
  ListChecks: "List", // no IconListChecks; closest is IconList
  LoaderCircle: "Loader", // no IconLoaderCircle; closest is IconLoader
  PanelLeftClose: "PanelLeftClose", // verify exists
  PanelsTopLeft: "Layout", // closest layout-like glyph (verify)
  Printer: "Printer",
  Redo2: "Redo", // verify exists
  RefreshCw: "Refresh",
  Replace: "Replace", // verify exists
  RotateCw: "Rotate", // no IconRotateCw; closest is IconRotate
  Scissors: "Scissors",
  Settings2: "Settings2",
  SquarePen: "SquarePen", // verify exists
  Strikethrough: "Strikethrough", // verify exists
  SunMoon: "SunMoon",
  Table: "Table",
  Tag: "Tag",
  Type: "Type", // verify exists
  Undo2: "Undo", // verify exists
  ZoomIn: "ZoomIn",
  ZoomOut: "ZoomOut",

  // Brand (replaces the custom github-mark in the cleanup phase)
  BrandGithub: "BrandGithub",
};
