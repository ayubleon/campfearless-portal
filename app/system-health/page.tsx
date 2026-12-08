import { AppSidebar } from "@/components/layout/app-sidebar"
import { RequireSuperAdmin } from "@/components/session/require-permission"
import { SiteHeader } from "@/components/layout/site-header"
import { SystemHealthScreen } from "@/components/system-health/system-health"
import { SidebarInset, SidebarProvider } from "@/ui/sidebar"

export const metadata = { title: "System health" }

export default function Page() {
  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        } as React.CSSProperties
      }
    >
      <AppSidebar variant="inset" />
      <SidebarInset>
        <SiteHeader title="System health" />
        <RequireSuperAdmin>
          <SystemHealthScreen />
        </RequireSuperAdmin>
      </SidebarInset>
    </SidebarProvider>
  )
}
