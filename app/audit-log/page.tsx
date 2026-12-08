import { AppSidebar } from "@/components/layout/app-sidebar"
import { AuditLogScreen } from "@/components/audit-log/audit-log"
import { RequirePermission } from "@/components/session/require-permission"
import { SiteHeader } from "@/components/layout/site-header"
import { SidebarInset, SidebarProvider } from "@/ui/sidebar"

export const metadata = { title: "Audit log" }

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; camp?: string; area?: string }> }) {
  const { q, camp, area } = await searchParams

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
        <SiteHeader title="Audit log" />
        <RequirePermission permission="view-audit-log">
          <AuditLogScreen initialQuery={q} initialCamp={camp} initialArea={area} />
        </RequirePermission>
      </SidebarInset>
    </SidebarProvider>
  )
}
