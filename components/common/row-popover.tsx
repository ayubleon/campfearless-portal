"use client"

import * as React from "react"
import { Popover } from "@base-ui/react/popover"
import { cn } from "@/lib/utils"

// A popover for a tag inside a table row (the roster's Phone tag, the Payments "Check code" badge). It looks like ui/popover, but it is placed inside
// the table's own scroll area (Base UI's "absolute" positioning), not pinned to the screen or laid over the page. The browser then moves it with the row
// as one piece whether the page scrolls or the table is swiped sideways; a popover outside that area only caught up with its row after each scroll
// step, which shook on a phone.
const tableScrollArea = '[data-slot="table-container"]'

export function RowPopover({
  trigger,
  label,
  open,
  onOpenChange,
  className,
  children,
}: {
  trigger: React.ReactElement // the tag's own <button>, which opens the popover
  label: string // what a screen reader announces for the popover
  open?: boolean
  onOpenChange?: (open: boolean) => void
  className?: string
  children: React.ReactNode
}) {
  // The table's scroll area the popover is placed in, found from the tag when it opens. Outside a table it falls back to the page.
  const [container, setContainer] = React.useState<HTMLElement | null>(null)
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next, details) => {
        // On a phone, Base UI closes a popover once a finger slides outside it, so scrolling the page or table shut it at once. A slide is a
        // scroll, not a "tap outside": keep it open then. A plain tap outside (no slide) still closes it.
        if (!next && details.reason === "outside-press" && details.event.type === "touchmove") {
          details.cancel()
          return
        }
        if (next && details.event.target instanceof Element) setContainer(details.event.target.closest<HTMLElement>(tableScrollArea))
        onOpenChange?.(next)
      }}
    >
      <Popover.Trigger render={trigger} />
      <Popover.Portal container={container ?? undefined}>
        <Popover.Positioner className="z-50" side="bottom" align="start" sideOffset={4} collisionPadding={16}>
          <Popover.Popup
            aria-label={label}
            className={cn(
              "flex w-72 origin-(--transform-origin) flex-col gap-4 rounded-3xl bg-popover p-4 text-sm text-popover-foreground shadow-(--popup-shadow) ring-1 ring-(--surface-ring) outline-hidden duration-100 dark:shadow-[0_14px_40px_4px_rgb(0_0_0/0.7)] data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
              className
            )}
          >
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
