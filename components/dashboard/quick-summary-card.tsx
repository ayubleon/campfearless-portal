"use client"

import * as React from "react"
import { IconPhoto } from "@tabler/icons-react"
import { Button } from "@/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/tooltip"
import { SummaryImageDialog } from "@/components/dashboard/summary-image"
import { summaryItems, type Source } from "@/lib/dashboard-summary"
import type { CampScope } from "@/lib/dashboard-stats"
import { softCardGradient } from "@/lib/card-gradient"
import { cn } from "@/lib/utils"

// The on-site total is the headline: a stronger grey than the other tiles, kept neutral (no orange).
const headlineTile = "bg-muted"

export function QuickSummary({ scope, editionId, editionName, source }: { scope: CampScope; editionId: string; editionName: string; source: Source }) {
  const [imageOpen, setImageOpen] = React.useState(false)
  const summary = React.useMemo(() => summaryItems(scope, editionId, source), [scope, editionId, source])
  // On the dashboard the on-site total (the headline, last in the image) leads the list; the saved image keeps its own order.
  const listed = [...summary.slice(-1), ...summary.slice(0, -1)]
  return (
    <Card className={cn("min-w-0 overflow-hidden", softCardGradient)}>
      <CardHeader>
        <CardTitle className="text-base">Quick summary</CardTitle>
        <CardDescription>{scope === "all" ? "Camper numbers at a glance" : `${scope} camper numbers at a glance`}</CardDescription>
        <CardAction>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button type="button" variant="outline" size="icon" aria-label="View summary as image" onClick={() => setImageOpen(true)}>
                <IconPhoto />
              </Button>
            </TooltipTrigger>
            <TooltipContent>View as image</TooltipContent>
          </Tooltip>
        </CardAction>
      </CardHeader>
      <CardContent>
        {/* The list reaches into the card's side padding (-mr-3 pr-3), so the scrollbar sits out in that gutter instead of on top of the tiles. */}
        <div className="-mr-3 flex max-h-72 flex-col gap-2 overflow-y-auto pr-3">
          {listed.map(([value, label], index) => (
            <div key={label} className={cn("rounded-2xl bg-muted/50 px-4 py-3", index === 0 && headlineTile)}>
              <div className={cn("font-semibold tabular-nums", index === 0 ? "text-xl" : "text-base")}>{value}</div>
              <div className="whitespace-pre-line text-sm text-muted-foreground">{label}</div>
            </div>
          ))}
        </div>
      </CardContent>
      <SummaryImageDialog
        open={imageOpen}
        items={summary}
        scopeLabel={`${scope === "all" ? "All camps" : scope} · ${editionName}`}
        onClose={() => setImageOpen(false)}
      />
    </Card>
  )
}
