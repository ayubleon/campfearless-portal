"use client"

import * as React from "react"

import { DropdownMenuItem } from "@/ui/dropdown-menu"
import { cn } from "@/lib/utils"

// The row of looks in the user menu. It is laid out like the tabs (same track, height, padding, corners and text as ui/tabs.tsx), but its pill is flat and grey. The pill sits behind the chosen one and glides to the next when it changes, the same way the tab pill
// does. The pill is moved by setting its position straight on the element, and the first placement has no glide so it is already
// in place when the menu opens. Like the tabs, an option has no hover box (data-no-glide keeps the menu's gliding highlight off it): only its text lights up. The options stay menu items, so the arrow keys still move between them.
export function LookSwitch({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly { id: string; name: string }[]
  value: string
  onChange: (id: string) => void
}) {
  const rowRef = React.useRef<HTMLDivElement>(null)
  const pillRef = React.useRef<HTMLSpanElement>(null)

  React.useLayoutEffect(() => {
    const row = rowRef.current
    const pill = pillRef.current
    if (!row || !pill) return
    const place = () => {
      const chosen = row.querySelector<HTMLElement>('[aria-checked="true"]')
      if (!chosen) {
        pill.style.opacity = "0"
        return
      }
      pill.style.opacity = "1"
      pill.style.width = `${chosen.offsetWidth}px`
      pill.style.height = `${chosen.offsetHeight}px`
      pill.style.transform = `translate(${chosen.offsetLeft}px, ${chosen.offsetTop}px)`
    }
    place()
    const ready = requestAnimationFrame(() => {
      pill.dataset.ready = ""
    })
    const resizes = new ResizeObserver(place)
    resizes.observe(row)
    return () => {
      cancelAnimationFrame(ready)
      resizes.disconnect()
    }
  }, [value])

  return (
    <div
      ref={rowRef}
      role="group"
      aria-label={label}
      className="relative mx-1 mb-1 inline-grid h-(--tabs-h) w-[calc(100%-0.5rem)] auto-cols-[1fr] grid-flow-col items-center justify-center rounded-(--tabs-radius) bg-foreground/[0.07] p-[3px] text-muted-foreground dark:bg-muted"
    >
      <span
        ref={pillRef}
        aria-hidden
        data-keep-transition=""
        className="pointer-events-none absolute top-0 left-0 rounded-(--tabs-trigger-radius) bg-foreground/15 opacity-0 transition-[transform,width,height] duration-250 ease-(--ease-glide) not-data-ready:transition-none motion-reduce:transition-none"
      />
      {options.map((option) => (
        // preventDefault keeps the menu open, so each look can be tried and compared before leaving.
        <DropdownMenuItem
          key={option.id}
          role="menuitemradio"
          aria-checked={value === option.id}
          data-no-glide=""
          className={cn(
            "relative z-10 inline-flex h-full min-h-0 items-center justify-center gap-1.5 rounded-(--tabs-trigger-radius) border border-transparent px-(--tabs-px) py-0.5 text-sm font-medium whitespace-nowrap text-foreground/60 hover:text-foreground focus:bg-transparent focus:text-foreground data-highlighted:text-foreground dark:text-muted-foreground dark:hover:text-foreground",
            value === option.id && "text-foreground dark:text-foreground"
          )}
          onSelect={(event) => {
            event.preventDefault()
            onChange(option.id)
          }}
        >
          {option.name}
        </DropdownMenuItem>
      ))}
    </div>
  )
}
