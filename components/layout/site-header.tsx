"use client"

import { Sun } from "lucide-react"
import { usePathname } from "next/navigation"
import { Badge } from "@/ui/badge"
import { liveMode } from "@/lib/supabase"
import { useAppTheme } from "@/components/layout/theme-provider"
import { Switch } from "@/ui/switch"
import { SidebarTrigger } from "@/ui/sidebar"

export function ThemeToggle() {
  const { theme, setTheme } = useAppTheme()
  const isDark = theme === "dark"

  return (
    <div className="ml-auto flex items-center gap-2">
      <Sun className="size-4 text-muted-foreground" aria-hidden="true" />
      <Switch checked={isDark} onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")} aria-label="Toggle dark mode" />
    </div>
  )
}

// With the database connected, these screens run on live data. The rest still show sample data and can't save, and say so.
const connectedRoutes = [
  "/dashboard",
  "/payments",
  "/registration",
  "/camp-setup",
  "/discounts",
  "/tribes",
  "/reports",
  "/audit-log",
  "/campuses-and-networks",
  "/users-and-roles",
  "/account",
  "/system-health",
]

export function SiteHeader({ title = "Dashboard" }: { title?: string }) {
  const pathname = usePathname()
  const sample = liveMode && !connectedRoutes.some((route) => pathname === route || pathname.startsWith(route + "/"))
  return (
    <header className="print:hidden flex h-(--header-height) shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
      <div className="flex w-full items-center gap-2 px-4 lg:gap-3 lg:px-6">
        <SidebarTrigger className="-ml-1" />
        <h1 className="text-base font-bold">{title}</h1>
        {sample && (
          <Badge variant="outline" className="border-2 border-border bg-muted text-muted-foreground">
            Sample data, not saved
          </Badge>
        )}
        <ThemeToggle />
      </div>
    </header>
  )
}
