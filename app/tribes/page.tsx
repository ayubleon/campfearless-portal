import { AppSidebar } from "@/components/layout/app-sidebar"
import { TribesScreen } from "@/components/tribes/tribes"
import { RequirePermission } from "@/components/session/require-permission"
import { SiteHeader } from "@/components/layout/site-header"
import { SidebarInset, SidebarProvider } from "@/ui/sidebar"

export const metadata = { title: "Tribes" }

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
        <SiteHeader title="Tribes" />
        <RequirePermission permission="view-records">
          <TribesScreen />
        </RequirePermission>
      </SidebarInset>
    </SidebarProvider>
  )
}
