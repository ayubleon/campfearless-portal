"use client"

import * as React from "react"
import { IconChevronDown } from "@tabler/icons-react"

import { cn } from "@/lib/utils"
import { Button } from "@/ui/button"
import { SelectTrigger, SelectValue } from "@/ui/select"

// The filter look, taken from ObsidianUI's dashboard shell: a raised control with no border. Its edge is a one-pixel ring drawn with a shadow, and the
// filter shows only its value and a chevron. The colours are the --filter-* tokens in app/globals.css.
export const filterControl =
  "h-(--control-h) gap-0 overflow-hidden rounded-(--control-radius) border-0 bg-(color:--filter-bg) px-0 py-0 font-normal text-foreground shadow-(--filter-shadow) hover:bg-(color:--filter-hover) aria-expanded:bg-(color:--filter-hover) data-[state=open]:bg-(color:--filter-hover) dark:hover:bg-(color:--filter-hover)"

// A filter set to something other than its "All" option is one shade on from the filter's own grey, with a clearer edge and medium text,
// so it's plain at a glance that the list is narrowed (with the raised look alone, "Karen" read the same as "All campuses").
const activeFilter =
  "bg-(color:--filter-active-bg) font-medium shadow-(--filter-active-shadow) hover:bg-(color:--filter-active-bg) aria-expanded:bg-(color:--filter-active-bg) data-[state=open]:bg-(color:--filter-active-bg) dark:hover:bg-(color:--filter-active-bg)"

// A filter that picks one value from a list. `active` is true when it narrows the list.
export function FilterTrigger({ className, active = false, ...props }: Omit<React.ComponentProps<typeof SelectTrigger>, "children"> & { active?: boolean }) {
  return (
    <SelectTrigger data-active={active || undefined} className={cn(filterControl, "pr-2.5", active && activeFilter, className)} {...props}>
      {/* Radix ignores a className on SelectValue, so the spacing sits on a wrapper. */}
      <span className="flex min-w-0 pr-1.5 pl-2.5">
        <SelectValue />
      </span>
    </SelectTrigger>
  )
}

// A filter that opens a menu (camps, editions, a date range). `children` is the value shown; `active` as for FilterTrigger.
export function FilterButton({ className, children, active = false, ...props }: Omit<React.ComponentProps<typeof Button>, "variant"> & { active?: boolean }) {
  return (
    <Button type="button" variant="ghost" data-active={active || undefined} className={cn(filterControl, active && activeFilter, className)} {...props}>
      <span className="flex min-w-0 items-center gap-2 pl-2.5">{children}</span>
      <IconChevronDown className="mr-2.5 ml-1.5 text-muted-foreground" />
    </Button>
  )
}

// A plain action that sits in a row of filters (Reset).
export function FilterAction({ className, ...props }: Omit<React.ComponentProps<typeof Button>, "variant">) {
  return <Button type="button" variant="ghost" className={cn(filterControl, "px-2.5", className)} {...props} />
}
