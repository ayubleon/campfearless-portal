"use client"

import * as React from "react"
import { Collapsible } from "radix-ui"
import { ChevronDown } from "lucide-react"

import { statusClass } from "@/lib/status"
import { cn } from "@/lib/utils"
import { Badge } from "@/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card"

// One pill of a card's summary, coloured like the status badges in the lists ("Working", "Needs a look", "Broken"; anything else is grey), so how
// things stand can be seen at a glance even while the card is folded. It may wrap onto a second line on a narrow screen.
export function SummaryBadge({ status, children }: { status: string; children: React.ReactNode }) {
  return (
    <Badge variant="outline" className={cn("h-auto whitespace-normal py-1 text-left", statusClass(status))}>
      {/* One span, because the badge lays its direct children out as columns, which split a sentence into blocks. */}
      <span>{children}</span>
    </Badge>
  )
}

// A card whose body folds away so a long page stays easy on the eyes. The whole heading is the button, and a one-line summary stays visible whether the
// body is open or folded, so a person still sees how things stand without opening it. Whether it starts open is the caller's call.
export function CollapsibleCard({
  title,
  description,
  summary,
  defaultOpen = true,
  contentClassName,
  children,
}: {
  title: string
  description: React.ReactNode
  summary?: React.ReactNode
  defaultOpen?: boolean
  contentClassName?: string
  children: React.ReactNode
}) {
  return (
    <Collapsible.Root defaultOpen={defaultOpen} asChild>
      <Card className="min-w-0 gap-0">
        <CardHeader>
          <Collapsible.Trigger className="group/trigger -m-2 flex items-start justify-between gap-3 rounded-xl p-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <span className="flex min-w-0 flex-col gap-1.5">
              <CardTitle className="text-base">{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
              {summary && <span className="mt-1 flex flex-wrap gap-2">{summary}</span>}
            </span>
            <ChevronDown
              aria-hidden
              className="mt-0.5 size-5 shrink-0 text-muted-foreground transition-transform group-data-[state=open]/trigger:rotate-180 motion-reduce:transition-none"
            />
          </Collapsible.Trigger>
        </CardHeader>
        <Collapsible.Content className="overflow-hidden data-[state=open]:animate-[collapsible-down_550ms_var(--ease-spring)] data-[state=closed]:animate-[collapsible-up_350ms_var(--ease-settle)] motion-reduce:animate-none">
          <CardContent className={cn("pt-(--card-spacing)", contentClassName)}>{children}</CardContent>
        </Collapsible.Content>
      </Card>
    </Collapsible.Root>
  )
}
