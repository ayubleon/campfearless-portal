"use client"

import { useEffect, useRef } from "react"

/** A small clock for the closing line. The hands show the visitor's current time and keep turning. The browser animates them (no timer): on mount we only work out where each hand starts. */
export function ClosingClock({ className }: { className?: string }) {
  const ref = useRef<SVGSVGElement>(null)

  useEffect(() => {
    const svg = ref.current
    if (!svg) return
    const now = new Date()
    const seconds = now.getSeconds() + now.getMilliseconds() / 1000
    const minutes = now.getMinutes() * 60 + seconds
    const hours = (now.getHours() % 12) * 3600 + minutes
    const set = (name: string, elapsed: number, period: number) => {
      svg.style.setProperty(`--${name}-a`, `${(elapsed / period) * 360}deg`)
      svg.style.setProperty(`--${name}-d`, `-${elapsed}s`)
    }
    set("s", seconds, 60)
    set("m", minutes, 3600)
    set("h", hours, 43200)
    svg.dataset.ready = "true"
  }, [])

  return (
    <svg ref={ref} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden className={className}>
      <circle cx="12" cy="12" r="9" strokeWidth="2" />
      <line className="clock-hand clock-hour" x1="12" y1="12" x2="12" y2="7.5" strokeWidth="2" />
      <line className="clock-hand clock-minute" x1="12" y1="12" x2="12" y2="5.5" strokeWidth="1.6" />
      <line className="clock-hand clock-second" x1="12" y1="13.5" x2="12" y2="4.5" strokeWidth="1" />
    </svg>
  )
}
