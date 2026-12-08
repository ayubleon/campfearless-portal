import { AppSidebar } from "@/components/layout/app-sidebar"
import { CampusesAndNetworksScreen } from "@/components/campuses/campuses-and-networks"
import { RequirePermission } from "@/components/session/require-permission"
import { SiteHeader } from "@/components/layout/site-header"
import { SidebarInset, SidebarProvider } from "@/ui/sidebar"

export const metadata = { title: "Networks and campuses" }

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
        <SiteHeader title="Networks and campuses" />
        <RequirePermission permission="manage-campuses">
          <CampusesAndNetworksScreen />
        </RequirePermission>
      </SidebarInset>
    </SidebarProvider>
  )
}
