"use client"

import * as React from "react"
import { IconAdjustmentsHorizontal, IconX } from "@tabler/icons-react"
import { Button } from "@/ui/button"
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/ui/sheet"

// Filters sit in a row. With sheetOnPhone they open instead in a bottom sheet behind one Filters button on a phone, so a long screen
// (Payments) isn't pushed down; the reports keep the row on every screen size.
export function FiltersBar({
  active,
  onReset,
  sheetOnPhone = false,
  children,
}: {
  active: number
  onReset: () => void
  sheetOnPhone?: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = React.useState(false)
  if (!sheetOnPhone) {
    return (
      <div className="flex flex-wrap gap-2">
        {children}
        {active > 0 && <ClearFilters onClick={onReset} />}
      </div>
    )
  }
  return (
    <>
      <div className="hidden flex-wrap gap-2 md:flex">
        {children}
        {active > 0 && <ClearFilters onClick={onReset} />}
      </div>
      <div className="md:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button type="button" variant="outline">
              <IconAdjustmentsHorizontal />
              Filters{active > 0 ? ` (${active})` : ""}
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" showCloseButton={false} className="max-h-[85dvh] overflow-y-auto rounded-t-xl">
            <SheetHeader>
              <SheetTitle className="text-base font-bold">Filters</SheetTitle>
            </SheetHeader>
            <div className="flex flex-col gap-3 px-4 [&_button]:w-full [&_button]:justify-between">{children}</div>
            <SheetFooter className="grid grid-cols-2 gap-3">
              <Button type="button" variant="outline" onClick={onReset}>
                Reset
              </Button>
              <Button type="button" onClick={() => setOpen(false)}>
                Done
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </div>
    </>
  )
}
// An action, not a filter, so it doesn't wear the filter look, and it only shows once there is something to clear.
function ClearFilters({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" variant="ghost" className="h-(--control-h) px-2.5 font-normal" onClick={onClick}>
      <IconX />
      Clear filters
    </Button>
  )
}

export const activeFilters = (filters: object, empty: object) =>
  Object.entries(filters).filter(([key, value]) => key !== "template" && JSON.stringify(value) !== JSON.stringify((empty as Record<string, unknown>)[key]))
    .length
