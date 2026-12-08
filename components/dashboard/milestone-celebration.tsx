"use client"

import * as React from "react"

import { formatNumber } from "@/lib/format"
import { FlameLogo } from "@/components/layout/flame-logo"

import { loadSeen, markedSeen, milestoneLines, pendingMilestone, saveSeen } from "@/lib/milestones"

// The dashboard celebrates 100, 300, 500 and 1,000 registered campers (all camps of the open edition). The flame grows with the milestone, the number
// counts up, and the line pops in word by word with its key word lit in the brand orange. Click, Escape or a few seconds closes it. See lib/milestones.ts.
const bonfire: Record<number, string> = {
  100: "h-40 w-40 sm:h-52 sm:w-52",
  300: "h-40 w-40 sm:h-52 sm:w-52",
  500: "h-40 w-40 sm:h-52 sm:w-52",
  1000: "h-40 w-40 sm:h-52 sm:w-52",
}
const embers = Array.from({ length: 16 }, (_, index) => ({
  left: 4 + ((index * 37) % 92),
  delay: (index % 8) * 0.55,
  duration: 4 + (index % 5) * 0.8,
  size: 3 + (index % 3),
}))

const reducedMotionQuery = "(prefers-reduced-motion: reduce)"
function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia(reducedMotionQuery)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}
const readReducedMotion = () => window.matchMedia(reducedMotionQuery).matches
const serverReducedMotion = () => false

function CountUp({ to }: { to: number }) {
  const [counted, setN] = React.useState(0)
  const reducedMotion = React.useSyncExternalStore(subscribeToReducedMotion, readReducedMotion, serverReducedMotion)
  const n = reducedMotion ? to : counted
  React.useEffect(() => {
    if (reducedMotion) return
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1800)
      setN(Math.round(to * (1 - Math.pow(1 - t, 3))))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [to, reducedMotion])
  return <>{formatNumber(n)}</>
}

export function MilestoneCelebration({ total, editionId }: { total: number; editionId: string }) {
  const [shown, setShown] = React.useState<number | null>(null)

  React.useEffect(() => {
    if (!editionId) return
    const seen = loadSeen(editionId)
    const milestone = pendingMilestone(total, seen)
    if (milestone === null) return
    saveSeen(editionId, markedSeen(total, seen))
    // eslint-disable-next-line react-hooks/set-state-in-effect -- shown only once per milestone: what was seen lives in browser storage, written just above
    setShown(milestone)
  }, [total, editionId])

  return shown === null ? null : <MilestoneOverlay milestone={shown} onClose={() => setShown(null)} />
}

// The celebration itself. The real dashboard shows it through MilestoneCelebration; the demo page shows it on demand.
function MilestoneOverlay({ milestone, onClose }: { milestone: number; onClose: () => void }) {
  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    const timer = window.setTimeout(onClose, 12000)
    window.addEventListener("keydown", onKey)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("keydown", onKey)
    }
  }, [onClose])
  const line = milestoneLines[milestone]
  // When the count reaches its number the fire surges and throws sparks (the count takes 1.8 seconds).
  const [surge, setSurge] = React.useState(false)
  React.useEffect(() => {
    const timer = window.setTimeout(() => setSurge(true), 1800)
    return () => window.clearTimeout(timer)
  }, [])
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${milestone} campers registered`}
      className="camp-egg fixed inset-0 z-[100] cursor-pointer overflow-hidden bg-black/85 text-center backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="camp-shake flex h-full w-full flex-col items-center justify-center gap-12 p-6 pb-24">
        <CampBackdrop />
        <FlameLogo className={bonfire[milestone]} surge={surge} />
        <div className="relative flex flex-col items-center gap-1 text-white">
          <div className="font-title text-6xl font-normal tabular-nums sm:text-8xl">
            <CountUp to={milestone} />
          </div>
          <div className="text-base font-semibold">campers registered</div>
        </div>
        <p className="relative mt-1 max-w-xl text-base text-white/70 sm:text-lg">{`${line.before} ${line.word}${/^[!.]/.test(line.after) ? "" : " "}${line.after}`}</p>
      </div>
    </div>
  )
}

// The night scene behind a celebration: round-crowned trees and tents along the bottom (the welcome site's scene) and embers drifting up the screen.
export function CampBackdrop() {
  return (
    <>
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-[22.5vw] min-h-56 bg-white/10 [mask-image:url(/camp-scene.svg?v=3)] [mask-position:center_bottom] [mask-repeat:no-repeat] [mask-size:cover] sm:min-h-72"
      />
      {embers.map((ember) => (
        <span
          key={ember.left}
          aria-hidden
          className="camp-ember-up absolute bottom-0 rounded-full bg-attention"
          style={{ left: `${ember.left}%`, width: ember.size, height: ember.size, animationDelay: `${ember.delay}s`, animationDuration: `${ember.duration}s` }}
        />
      ))}
    </>
  )
}
