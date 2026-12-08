"use client"

import * as React from "react"
import { Collapsible } from "radix-ui"
import { ChevronDown } from "lucide-react"

import { readFoldChoice, saveFoldChoice, subscribeToFoldChoice } from "@/lib/dashboard-fold"

// The dashboard's camp tabs, charts and quick summary, with a bar above them that folds them away. `actions` stay on the bar when folded (the refresh button). The person's choice is remembered on this device; until they make
// one, `foldedByDefault` decides. The content is padded and pulled back with negative margins because its overflow-hidden (needed for the fold animation) would otherwise clip the cards' outer ring and shadow. Folded content is not drawn at all, so a folded dashboard is also lighter to load.
export function ChartsFold({ foldedByDefault, actions, children }: { foldedByDefault: boolean; actions?: React.ReactNode; children: React.ReactNode }) {
  const choice = React.useSyncExternalStore(subscribeToFoldChoice, readFoldChoice, () => null)
  const folded = choice === null ? foldedByDefault : choice === "folded"

  return (
    <Collapsible.Root open={!folded} onOpenChange={(open) => saveFoldChoice(!open)}>
      <div className="flex items-center gap-3">
        <Collapsible.Trigger className="group/trigger flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl px-1 py-1 text-left text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
          <span>Charts and summary</span>
          <ChevronDown aria-hidden className="size-4 shrink-0 transition-transform group-data-[state=open]/trigger:rotate-180 motion-reduce:transition-none" />
        </Collapsible.Trigger>
        {actions}
      </div>
      <Collapsible.Content className="-mx-3 -mb-4 overflow-hidden px-3 pb-4 data-[state=open]:animate-[collapsible-down_550ms_var(--ease-spring)] data-[state=closed]:animate-[collapsible-up_280ms_var(--ease-glide)] motion-reduce:animate-none">
        <div className="pt-3">{children}</div>
      </Collapsible.Content>
    </Collapsible.Root>
  )
}
