"use client"

import * as React from "react"
import { toast } from "sonner"

import { FlameLogo } from "@/components/layout/flame-logo"
import { CampBackdrop } from "@/components/dashboard/milestone-celebration"

// Two small surprises, nothing saved and nothing in the audit log.
// 1. Click the logo in the sidebar three times quickly: the logo burns in the middle of the screen. Click, Escape or a few seconds closes it.
// 2. Type "marshmallow" into any search box: a toast says it has been toasted. The search itself carries on as normal.
const campfireEvent = "camp-fearless:campfire"
const clicks = { count: 0, last: 0 }

// Called by the sidebar logo. The count lives here, not in the sidebar, so it survives the page change the first click may cause.
export function registerLogoClick() {
  const now = Date.now()
  clicks.count = now - clicks.last > 1200 ? 1 : clicks.count + 1
  clicks.last = now
  if (clicks.count >= 3) {
    clicks.count = 0
    window.dispatchEvent(new Event(campfireEvent))
  }
}

export function EasterEggs() {
  const [fire, setFire] = React.useState(false)

  React.useEffect(() => {
    const show = () => setFire(true)
    window.addEventListener(campfireEvent, show)
    return () => window.removeEventListener(campfireEvent, show)
  }, [])

  React.useEffect(() => {
    if (!fire) return
    const close = () => setFire(false)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close()
    }
    const timer = window.setTimeout(close, 7000)
    window.addEventListener("keydown", onKey)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("keydown", onKey)
    }
  }, [fire])

  React.useEffect(() => {
    const had = new WeakMap<EventTarget, boolean>()
    const onInput = (event: Event) => {
      const input = event.target
      if (!(input instanceof HTMLInputElement) || !/^search/i.test(input.getAttribute("aria-label") ?? "")) return
      const has = input.value.toLowerCase().includes("marshmallow")
      if (has && !had.get(input)) toast.success("Marshmallow successfully toasted")
      had.set(input, has)
    }
    document.addEventListener("input", onInput, true)
    return () => document.removeEventListener("input", onInput, true)
  }, [])

  if (!fire) return null
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Campfire"
      className="camp-egg fixed inset-0 z-[100] flex cursor-pointer items-center justify-center overflow-hidden bg-black/80 backdrop-blur-sm"
      onClick={() => setFire(false)}
    >
      <CampBackdrop />
      <FlameLogo className="relative h-64 w-64 sm:h-80 sm:w-80" />
    </div>
  )
}
