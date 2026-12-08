import { AppSidebar } from "@/components/layout/app-sidebar"
import { SiteHeader } from "@/components/layout/site-header"
import { SystemHealthSkeleton } from "@/components/system-health/system-health-skeleton"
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
        <SiteHeader title="System health" />
        <SystemHealthSkeleton />
      </SidebarInset>
    </SidebarProvider>
  )
}
