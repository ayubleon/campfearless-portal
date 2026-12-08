import * as React from "react"
import { rowSpring } from "@/lib/spring"

// Two ways a tab can change what a table shows, both copied from ObsidianUI's dashboard shell (timings from its source):
// - useTabSwap: the tab changes the whole content (Reports, Discounts). The old content leaves (slides 28px right, blurs and fades over 220ms), then the new
//   content comes in (fades in while dropping 6px, 220ms). `phase` goes out, in, idle: put it on the area around the tables as data-swap, with `ref`.
//   `shown` is the tab whose content is on screen, which trails the tab itself (the pill) by the time the old content takes to leave.
// - useTabPulse: the tab filters the rows of one table (the roster). `swapping` is true while the rows move, which useSwapRows turns into rows
//   that leave, then rows that arrive while the rest glide to their place (and the card eases to its new height, through useFollowHeight).
// Either way the area around the tables eases to the new content's height on the same spring, so it grows or shrinks instead of jumping. Nothing
// moves on first render, and under reduced motion the content changes at once.
const exitMs = 220
const enterMs = 220
// How long the rows of a filtering tab keep moving: they leave (220ms), then the rest glide up on the spring.
const swapMs = 600

export type SwapPhase = "idle" | "out" | "in"

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

// The area's height is noted after every commit; when the content changes (`kick`), it is eased from that height to the new content's height.
export function useFollowHeight(kick: boolean) {
  const ref = React.useRef<HTMLElement | null>(null)
  const lastHeight = React.useRef(0)
  const animating = React.useRef(false)
  React.useLayoutEffect(() => {
    const area = ref.current
    if (!area) return
    if (kick && !animating.current) {
      area.style.height = ""
      const to = area.getBoundingClientRect().height
      const from = lastHeight.current
      if (from > 0 && from !== to) {
        animating.current = true
        // Clipped with a little margin all round, not overflow: hidden, which would cut off the cards' 1px rings and make their borders blink.
        area.style.clipPath = "inset(-3px)"
        area.style.height = `${from}px`
        void area.offsetHeight
        area.style.transition = `height ${rowSpring.ms}ms ${rowSpring.easing}`
        area.style.height = `${to}px`
        window.setTimeout(() => {
          area.style.height = ""
          area.style.clipPath = ""
          area.style.transition = ""
          animating.current = false
        }, rowSpring.ms + 30)
        return
      }
    }
    if (!animating.current) lastHeight.current = area.getBoundingClientRect().height
  })
  return ref
}

export function useTabSwap<T>(tab: T) {
  const [shown, setShown] = React.useState(tab)
  const [seen, setSeen] = React.useState(tab)
  const [phase, setPhase] = React.useState<SwapPhase>("idle")

  if (seen !== tab) {
    setSeen(tab)
    if (prefersReducedMotion()) setShown(tab)
    else setPhase("out")
  }

  React.useEffect(() => {
    if (phase === "idle") return
    const timer = setTimeout(
      () => {
        if (phase === "out") {
          setShown(tab)
          setPhase("in")
        } else setPhase("idle")
      },
      phase === "out" ? exitMs : enterMs
    )
    return () => clearTimeout(timer)
  }, [phase, tab])

  const ref = useFollowHeight(phase === "in")
  return { shown, phase, ref }
}

export function useTabPulse<T>(tab: T) {
  const [seen, setSeen] = React.useState(tab)
  const [active, setActive] = React.useState(false)
  const changing = seen !== tab && !prefersReducedMotion()
  if (seen !== tab) {
    setSeen(tab)
    if (!prefersReducedMotion()) setActive(true)
  }
  React.useEffect(() => {
    if (!active) return
    const timer = setTimeout(() => setActive(false), swapMs)
    return () => clearTimeout(timer)
  }, [active, tab])
  // `changing` is true only in the render that sees the new tab, so the rows can tell at once, before the state above has settled.
  return { swapping: changing || active }
}
