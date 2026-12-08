"use client"

import * as React from "react"
import { CheckCircle2, CircleHelp, ExternalLink, RefreshCw, TriangleAlert, XCircle } from "lucide-react"

import { formatDateTime } from "@/lib/format"
import { buildHealthReport, overallHeadline, type HealthCheck, type HealthReport, type HealthStatus } from "@/lib/health-report"
import { sampleHealthInputs } from "@/lib/demo/health"
import { statusClass } from "@/lib/status"
import { statusPageUrl } from "@/lib/status-page"
import { liveMode, supabase } from "@/lib/supabase"
import { cn } from "@/lib/utils"
import { Badge } from "@/ui/badge"
import { Button } from "@/ui/button"
import { BackupsCard } from "@/components/system-health/backups-card"
import { CollapsibleCard, SummaryBadge } from "@/components/system-health/collapsible-card"
import { LoadingButton } from "@/components/common/loading-button"

// What each status looks like: the word on the badge, the icon, and the colours. Everything that works stays quiet; colour is for what needs a person.
const looks: Record<HealthStatus, { label: string; Icon: typeof CheckCircle2; iconClass: string }> = {
  ok: { label: "Working", Icon: CheckCircle2, iconClass: "text-status-checked-in-foreground" },
  warning: { label: "Needs a look", Icon: TriangleAlert, iconClass: "text-warning" },
  problem: { label: "Broken", Icon: XCircle, iconClass: "text-destructive" },
  unknown: { label: "Not monitored", Icon: CircleHelp, iconClass: "text-muted-foreground" },
}

// The banner at the top stays plain when all is well and takes a colour only when something needs a person.
const bannerClass: Record<HealthReport["overall"], string> = {
  ok: "bg-muted/30",
  warning: "border-status-paused-foreground/25 bg-status-paused/40",
  problem: "border-status-flagged-foreground/25 bg-status-flagged/40",
}
const dotClass: Partial<Record<HealthReport["overall"], string>> = { warning: "bg-warning", problem: "bg-destructive" }

const loadFailed = "Failed to run the checks. Something went wrong on our end. Please try again."

// Asks the portal's own server to run the checks as the signed-in Super admin. Throws a plain sentence on any failure.
async function fetchLiveReport(): Promise<HealthReport> {
  const {
    data: { session },
  } = await supabase!.auth.getSession()
  const response = await fetch("/api/health", { headers: { Authorization: `Bearer ${session?.access_token ?? ""}` }, cache: "no-store" })
  const answer = (await response.json().catch(() => null)) as { ok?: boolean; message?: string; report?: HealthReport } | null
  if (!answer?.ok || !answer.report) throw new Error(answer?.message ?? loadFailed)
  return answer.report
}

async function runChecks(): Promise<HealthReport> {
  if (liveMode) return await fetchLiveReport()
  await new Promise((resolve) => setTimeout(resolve, 600))
  return buildHealthReport(sampleHealthInputs())
}

function CheckRow({ check }: { check: HealthCheck }) {
  const { label, Icon, iconClass } = looks[check.status]
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <Icon className={cn("mt-0.5 size-5 shrink-0", iconClass)} aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {/* The status sits beside the title only, so the text below can use the full width, which matters on a phone. */}
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-medium">{check.title}</h3>
          <Badge variant="outline" className={cn("shrink-0 whitespace-nowrap", statusClass(label))}>
            {label}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">{check.detail}</p>
        {check.action && (
          <p className="mt-1 rounded-xl bg-muted/50 px-3 py-2 text-sm">
            <span className="font-medium">What to do: </span>
            {check.action}
          </p>
        )}
      </div>
    </li>
  )
}

function CheckList({ checks }: { checks: HealthCheck[] }) {
  return (
    <ul className="-mx-(--card-spacing) divide-y overflow-hidden border-y sm:mx-0 sm:rounded-2xl sm:border">
      {checks.map((item) => (
        <CheckRow key={item.id} check={item} />
      ))}
    </ul>
  )
}

// A folded card says how its checks stand as coloured badges: how many are working out of all of them ("6/6 working"), then what else was found
// ("1 needs a look"). A list opens by itself only when something in it needs a person; otherwise it stays folded and quiet.
const needsAttention = (checks: HealthCheck[]) => checks.some((item) => item.status === "warning" || item.status === "problem")
function checkSummary(checks: HealthCheck[]) {
  const count = (status: HealthStatus) => checks.filter((item) => item.status === status).length
  const others = (["problem", "warning", "unknown"] as const).filter((status) => count(status) > 0)
  return (
    <>
      {(count("ok") > 0 || others.length === 0) && (
        <SummaryBadge status={looks.ok.label}>
          {count("ok")}/{checks.length} working
        </SummaryBadge>
      )}
      {others.map((status) => (
        <SummaryBadge key={status} status={looks[status].label}>
          {count(status)} {looks[status].label.toLowerCase()}
        </SummaryBadge>
      ))}
    </>
  )
}

export function SystemHealthScreen() {
  const [report, setReport] = React.useState<HealthReport | null>(null)
  const [error, setError] = React.useState("")
  const [running, setRunning] = React.useState(true)

  const check = React.useCallback(async () => {
    try {
      setReport(await runChecks())
      setError("")
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : loadFailed)
    } finally {
      setRunning(false)
    }
  }, [])
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the checks run once when the page opens; the result only arrives after the server answers
    void check()
  }, [check])
  const checkAgain = () => {
    setRunning(true)
    void check()
  }

  const overall = report?.overall
  const automated = report?.checks.filter((item) => item.kind === "automated") ?? []
  const manual = report?.checks.filter((item) => item.kind === "manual") ?? []
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6">
      <div className={cn("flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-4", overall ? bannerClass[overall] : bannerClass.ok)}>
        <div className="flex flex-col gap-1">
          <h2 role="status" className="flex items-center gap-2.5 text-xl font-bold">
            {report ? overallHeadline[report.overall] : "Running the checks..."}
            {overall && dotClass[overall] && <span aria-hidden className={cn("size-2.5 rounded-full", dotClass[overall])} />}
          </h2>
          <p className="text-sm text-muted-foreground">{report ? `Last checked ${formatDateTime(new Date(report.checkedAt))}` : "This takes a few seconds."}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline">
            <a href={statusPageUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink />
              Public status page
            </a>
          </Button>
          <LoadingButton type="button" variant="outline" pending={running} loadingLabel="Checking..." onClick={checkAgain}>
            <RefreshCw />
            Check again
          </LoadingButton>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {report && (
        <>
          <CollapsibleCard
            title="Automated checks"
            description="Live status of core services and integrations"
            summary={checkSummary(automated)}
            defaultOpen={needsAttention(automated)}
          >
            <CheckList checks={automated} />
          </CollapsibleCard>
          <CollapsibleCard
            title="Manual verification"
            description="External services that can't be tracked automatically"
            summary={checkSummary(manual)}
            defaultOpen={needsAttention(manual)}
          >
            <CheckList checks={manual} />
          </CollapsibleCard>
          <BackupsCard />
          <p className="text-center text-xs text-muted-foreground">
            {liveMode
              ? "Super admin access only. Checks refresh on load and when you run Check again."
              : "Demo data only: no real system is being checked. Super admin access only."}
          </p>
        </>
      )}
    </main>
  )
}
