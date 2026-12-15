import type { TablerIcon } from "@tabler/icons-react";

/**
 * Shared icon component type.
 *
 * Replaces `LucideIcon` from lucide-react. The app is migrating to Tabler Icons
 * (@tabler/icons-react) per issue #92, so every icon slot is typed against this
 * single type. Individual phases swap the icon *values* from lucide to Tabler;
 * this type stays constant so those phases don't touch types again.
 */
export type Icon = TablerIcon;
