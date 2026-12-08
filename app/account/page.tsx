import { AppSidebar } from "@/components/layout/app-sidebar"
import { AccountScreen } from "@/components/account/account"
import { SiteHeader } from "@/components/layout/site-header"
import { SidebarInset, SidebarProvider } from "@/ui/sidebar"

export const metadata = { title: "Account" }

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
        <SiteHeader title="Account" />
        <AccountScreen />
      </SidebarInset>
    </SidebarProvider>
  )
}
