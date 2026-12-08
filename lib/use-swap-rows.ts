import * as React from "react"
import { rowSpring } from "@/lib/spring"

// The rows of a table that a tab filters, moving the way ObsidianUI's do (see use-tab-swap.ts), only while `swapping` so sorting, paging and
// searching are untouched. Step one: the rows that are not in the new set stay where they are for 220ms while they slide right and fade
// (`leaving`); nothing else moves yet, so the table never has both the old and the new rows in it at once. Step two: they go, the new rows fade in
// while dropping 6px (`entering`), and the rows that stayed glide to their new place on a spring (useRowFlip). `releasing` is true for that second
// step, which is when the card around the table eases to its new height.
const exitMs = 220

type Held<T> = { rows: T[]; leaving: ReadonlySet<string> }

export function useSwapRows<T>(rows: T[], idOf: (row: T) => string, swapping: boolean) {
  const key = rows.map(idOf).join("|")
  const [seen, setSeen] = React.useState({ key, rows })
  const [held, setHeld] = React.useState<Held<T> | null>(null)
  const [entering, setEntering] = React.useState<ReadonlySet<string> | null>(null)

  if (seen.key !== key) {
    setSeen({ key, rows })
    if (swapping) {
      const nowIds = new Set(rows.map(idOf))
      const base = held ? held.rows : seen.rows
      setHeld({ rows: base, leaving: new Set(base.map(idOf).filter((id) => !nowIds.has(id))) })
      setEntering(null)
    }
  }

  React.useEffect(() => {
    if (!held) return
    const timer = setTimeout(() => {
      const heldIds = new Set(held.rows.map(idOf))
      setEntering(new Set(rows.map(idOf).filter((id) => !heldIds.has(id))))
      setHeld(null)
    }, exitMs)
    return () => clearTimeout(timer)
  }, [held, key]) // eslint-disable-line react-hooks/exhaustive-deps -- `rows` is read when the timer fires; `key` says when it changed

  React.useEffect(() => {
    if (!entering) return
    const timer = setTimeout(() => setEntering(null), exitMs)
    return () => clearTimeout(timer)
  }, [entering])

  return {
    rows: held ? held.rows : rows,
    leaving: (id: string) => held?.leaving.has(id) ?? false,
    entering: (id: string) => entering?.has(id) ?? false,
    releasing: entering !== null,
    // True in the very render that starts the hold too, when `held` has been asked for but not yet read back.
    holding: held !== null || (seen.key !== key && swapping),
  }
}

// After every commit the position of each row (marked data-row-id) is noted; while `swapping`, a row that ended up somewhere else is animated from
// where it was to where it is, on the spring. Only layout positions are used (offsetTop), so a row that is still moving is measured where it will be.
export function useRowFlip(body: React.RefObject<HTMLElement | null>, swapping: boolean) {
  const tops = React.useRef(new Map<string, number>())
  React.useLayoutEffect(() => {
    const rows = Array.from(body.current?.querySelectorAll<HTMLElement>("[data-row-id]") ?? [])
    const next = new Map(rows.map((row) => [row.dataset.rowId ?? "", row.offsetTop]))
    if (swapping) {
      rows.forEach((row) => {
        const was = tops.current.get(row.dataset.rowId ?? "")
        const now = row.offsetTop
        if (was === undefined || was === now || row.classList.contains("row-swap-leaving")) return
        row.animate([{ transform: `translateY(${was - now}px)` }, { transform: "none" }], { duration: rowSpring.ms, easing: rowSpring.easing })
      })
    }
    tops.current = next
  })
}
