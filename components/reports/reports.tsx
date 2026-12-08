"use client"

import { useSession } from "@/components/session/session-provider"
import { useLiveReports } from "@/lib/use-live-reports"
import * as React from "react"
import { IconRefresh } from "@tabler/icons-react"
import { toast } from "sonner"

import { RegistrationTrendReport } from "@/components/reports/registration-trend"
import { cn } from "@/lib/utils"
import { Button } from "@/ui/button"
import { useTabSwap } from "@/lib/use-tab-swap"
import { Tabs, TabsList, TabsTrigger } from "@/ui/tabs"
import { CampersReport } from "@/components/reports/campers-report"
import { FacilitatorsReport } from "@/components/reports/facilitators-report"

export function ReportsScreen() {
  const { userId } = useSession()
  const [kind, setKind] = React.useState("campers")
  const { shown, phase, ref: swapRef } = useTabSwap(kind)
  // Bumped after the records are read again; the reports rebuild their rows from it, and nothing else (filters, title, tab) is reset.
  const [loaded, setLoaded] = React.useState(0)
  const [refreshing, setRefreshing] = React.useState(false)
  const rebuildReports = React.useCallback(() => setLoaded((current) => current + 1), [])
  const { refreshNow } = useLiveReports(rebuildReports)

  const refresh = async () => {
    if (refreshing) return
    setRefreshing(true)
    try {
      await refreshNow()
    } catch {
      toast.error("Failed to refresh the reports. Something went wrong on our end. Please try again.")
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6 print:p-0">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Tabs value={kind} onValueChange={setKind} className="w-fit min-w-0 max-w-full overflow-x-auto">
          <TabsList>
            <TabsTrigger className="w-full" value="campers">
              Campers
            </TabsTrigger>
            <TabsTrigger className="w-full" value="facilitators">
              Facilitators
            </TabsTrigger>
            <TabsTrigger className="w-full" value="trend" aria-label="Registration trend">
              <span className="sm:hidden">Reg trend</span>
              <span className="hidden sm:inline">Registration trend</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-muted-foreground"
          disabled={refreshing}
          aria-label="Refresh the reports"
          onClick={() => void refresh()}
        >
          <IconRefresh className={cn(refreshing && "animate-spin")} />
        </Button>
      </div>
      {/* The tab moves at once; the report follows it in two steps (the old rows fade out, the new ones rise in). */}
      <div ref={swapRef as React.Ref<HTMLDivElement>} data-swap={phase} className="flex min-w-0 flex-1 flex-col gap-4">
        {shown === "campers" ? (
          <CampersReport key={userId} loaded={loaded} />
        ) : shown === "facilitators" ? (
          <FacilitatorsReport key={userId} loaded={loaded} />
        ) : (
          <RegistrationTrendReport key={userId} loaded={loaded} />
        )}
      </div>
    </main>
  )
}
