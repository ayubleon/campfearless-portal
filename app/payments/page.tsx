import { AppSidebar } from "@/components/layout/app-sidebar"
import { PaymentsScreen } from "@/components/payments/payments"
import { RequirePermission } from "@/components/session/require-permission"
import { SiteHeader } from "@/components/layout/site-header"
import { SidebarInset, SidebarProvider } from "@/ui/sidebar"

export const metadata = { title: "Payments" }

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
        <SiteHeader title="Payments" />
        <RequirePermission permission="verify-payments">
          <PaymentsScreen />
        </RequirePermission>
      </SidebarInset>
    </SidebarProvider>
  )
}
