import { IconCommand } from "@tabler/icons-react"
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import type { AppCommand } from "../../../features/commands/palette-commands";

const GROUP_LABELS: Record<string, string> = {
  File: "File",
  Edit: "Edit",
  Format: "Format",
  View: "View",
  App: "App",
  Help: "Help",
};

interface MobileMenuProps {
  /** Every app command, built by buildAppCommands. Each command carries its own `run`. */
  commands: AppCommand[];
  /** Tailwind classes applied to the outer wrapper (used to hide on desktop). */
  className?: string;
}

/** Mobile-only navigation: a hamburger button that opens a bottom sheet listing every command. */
export function MobileMenu({ commands, className }: MobileMenuProps) {
  // Group commands by their group, preserving the order they appear in.
  const byGroup = new Map<string, AppCommand[]>();
  for (const command of commands) {
    const group = command.group;
    if (!byGroup.has(group)) byGroup.set(group, []);
    byGroup.get(group)!.push(command);
  }

  return (
    <div className={className}>
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="Menu" data-testid="mobile-menu-button">
            <IconCommand className="size-5" aria-hidden="true" />
            <span className="sr-only">Menu</span>
          </Button>
        </SheetTrigger>
        <SheetContent className="p-0">
          <SheetHeader>
            <SheetTitle>Menu</SheetTitle>
          </SheetHeader>
          <div className="overflow-y-auto max-h-[60dvh]">
            {[...byGroup.entries()].map(([group, items]) => (
              <section key={group} className="border-b border-border last:border-0">
                <h3 className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {GROUP_LABELS[group] ?? group}
                </h3>
                {items.map((command) => (
                  <button
                    key={command.id}
                    type="button"
                    onClick={() => command.run()}
                    disabled={!command.enabled}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-none border-y border-border px-4 py-4 text-left text-sm transition-colors",
                      !command.enabled
                        ? "opacity-50 pointer-events-none"
                        : command.checked
                        ? "bg-accent text-accent-foreground"
                        : "hover:bg-accent/50 hover:text-accent-foreground"
                    )}
                  >
                    <span>{command.label}</span>
                    {command.checked ? (
                      <span className="shrink-0 opacity-70">✓</span>
                    ) : (
                      <span className="shrink-0 opacity-0">✓</span>
                    )}
                  </button>
                ))}
              </section>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
