import { AppSidebar } from "@/components/layout/app-sidebar"
import { DiscountsScreen } from "@/components/discounts/discounts"
import { RequirePermission } from "@/components/session/require-permission"
import { SiteHeader } from "@/components/layout/site-header"
import { SidebarInset, SidebarProvider } from "@/ui/sidebar"

export const metadata = { title: "Discounts" }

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
        <SiteHeader title="Discounts" />
        <RequirePermission permission="view-records">
          <DiscountsScreen />
        </RequirePermission>
      </SidebarInset>
    </SidebarProvider>
  )
}
