import {
  IconCircleCheck,
  IconHelpCircle as IconInfo,
  IconLoader,
  IconOctagon as IconOctagonX,
  IconAlertTriangle as IconTriangleAlert,
} from "@tabler/icons-react"
import { useThemeStore } from "@/features/theme/theme-store"
import { Toaster as Sonner, type ToasterProps } from "sonner"

const Toaster = ({ ...props }: ToasterProps) => {
  // The app owns its theme (light/dark), so follow that instead of next-themes.
  const theme = useThemeStore((state) => state.resolvedTheme)

  return (
    <Sonner
      theme={theme}
      className="toaster group"
      icons={{
        success: <IconCircleCheck className="size-4" />,
        info: <IconInfo className="size-4" />,
        warning: <IconTriangleAlert className="size-4" />,
        error: <IconOctagonX className="size-4" />,
        loading: <IconLoader className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
