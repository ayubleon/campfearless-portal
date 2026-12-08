import { AppSidebar } from "@/components/layout/app-sidebar"
import { AccountSkeleton } from "@/components/account/account-skeleton"
import { SiteHeader } from "@/components/layout/site-header"
import { SidebarInset, SidebarProvider } from "@/ui/sidebar"

export default function Loading() {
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
        <AccountSkeleton />
      </SidebarInset>
    </SidebarProvider>
  )
}
