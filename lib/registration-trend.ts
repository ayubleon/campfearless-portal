import type { Camper } from "@/lib/records"

// Registration momentum: how many campers registered each day, split into those who registered themselves and those who got a discount.
// Days are Kenya calendar days (UTC+3, no daylight saving), so a registration at 23:30 counts for the day the camper saw.

export type TrendDay = { day: string; natural: number; discounted: number; walkIn: number; total: number }
export type TrendFilters = { editionIds: string[]; camps: string[]; campus: string }
export type TrendKey = "natural" | "discounted" | "walkIn"

const kenyaOffsetMs = 3 * 60 * 60 * 1000
const dayMs = 24 * 60 * 60 * 1000

// "2026-10-14" for an ISO time or a Date, on the Kenya calendar.
export function kenyaDay(time: string | Date): string {
  const stamp = typeof time === "string" ? Date.parse(time) : time.getTime()
  return new Date(stamp + kenyaOffsetMs).toISOString().slice(0, 10)
}

export const addDays = (day: string, count: number) => new Date(Date.parse(`${day}T00:00:00Z`) + count * dayMs).toISOString().slice(0, 10)

// How a camper got a discount: a code worth 100% ("full") or a code worth part of the fee ("part"). "staff" is an old waiver with no code (discounts are
// now only made as codes, so it is counted under All but is not a filter choice).
export type DiscountKind = "full" | "part" | "staff"
export const discountKinds: { value: DiscountKind; label: string }[] = [
  { value: "full", label: "100% (waived)" },
  { value: "part", label: "Part discounts" },
]

// Null for a natural registration. A discounted registration here is any registration that did not pay the full fee: a discount code, a waiver record, or no payment at all.
export function discountKind(camper: Camper): DiscountKind | null {
  const percent = camper.discountPercent ?? 0
  if (percent >= 100) return "full"
  if (percent > 0) return "part"
  return camper.waiver !== null || camper.paymentId === null ? "staff" : null
}

// How Reports shows a camper's discount: the group (for the filter and the template) and the text for the Discount column.
export const discountGroups = ["100% (waived)", "Part discount", "No discount"] as const
export function discountOf(camper: Camper): { group: (typeof discountGroups)[number]; text: string } {
  const kind = discountKind(camper)
  if (kind === null) return { group: "No discount", text: "-" }
  if (kind === "part") return { group: "Part discount", text: `${camper.discountPercent}%` }
  return { group: "100% (waived)", text: "100%" }
}

export function trendCampers(campers: Camper[], filters: TrendFilters): Camper[] {
  return campers.filter(
    (camper) =>
      camper.registeredAt !== undefined &&
      filters.editionIds.includes(camper.editionId) &&
      filters.camps.includes(camper.camp) &&
      (filters.campus === "all" || camper.campus === filters.campus)
  )
}

// One entry per day from the first registration to the last one, or to `until` when it is later (days with nobody are shown as 0).
// `only` keeps one kind of discount on the discounted line; natural and walk-in registrations are not affected.
export function dailyTrend(campers: Camper[], until?: string, only: DiscountKind | "all" = "all"): TrendDay[] {
  const counts = new Map<string, TrendDay>()
  for (const camper of campers) {
    if (!camper.registeredAt) continue
    const kind = discountKind(camper)
    if (kind !== null && only !== "all" && kind !== only) continue
    const day = kenyaDay(camper.registeredAt)
    const entry = counts.get(day) ?? { day, natural: 0, discounted: 0, walkIn: 0, total: 0 }
    if (kind !== null) entry.discounted += 1
    else if (camper.channel === "Walk-in") entry.walkIn += 1
    else entry.natural += 1
    entry.total += 1
    counts.set(day, entry)
  }
  if (counts.size === 0) return []
  const days = [...counts.keys()].sort()
  const last = until && until > days[days.length - 1] ? until : days[days.length - 1]
  const result: TrendDay[] = []
  for (let day = days[0]; day <= last; day = addDays(day, 1)) result.push(counts.get(day) ?? { day, natural: 0, discounted: 0, walkIn: 0, total: 0 })
  return result
}

export function runningTotal(days: TrendDay[]): TrendDay[] {
  const sum = { natural: 0, discounted: 0, walkIn: 0, total: 0 }
  return days.map((entry) => {
    sum.natural += entry.natural
    sum.discounted += entry.discounted
    sum.walkIn += entry.walkIn
    sum.total += entry.total
    return { day: entry.day, ...sum }
  })
}

// The busiest day for a series; the earliest wins a tie. Null when nobody registered.
export function peakDay(days: TrendDay[], key: TrendKey | "total"): { day: string; count: number } | null {
  let best: { day: string; count: number } | null = null
  for (const entry of days) if (entry[key] > 0 && (best === null || entry[key] > best.count)) best = { day: entry.day, count: entry[key] }
  return best
}

export function trendTotals(days: TrendDay[]) {
  const totals = days.reduce(
    (sum, entry) => ({
      natural: sum.natural + entry.natural,
      discounted: sum.discounted + entry.discounted,
      walkIn: sum.walkIn + entry.walkIn,
      total: sum.total + entry.total,
    }),
    { natural: 0, discounted: 0, walkIn: 0, total: 0 }
  )
  return { ...totals, discountedShare: totals.total === 0 ? 0 : Math.round((totals.discounted / totals.total) * 100) }
}

// Dates the camp's own settings put on the timeline: the link opens, the closing countdown begins (14 days before it closes, when shown), the link closes.
export function trendMarkers(details: { opens: Date | null; closes: Date | null }, showCountdown: boolean): { day: string; label: string }[] {
  const markers: { day: string; label: string }[] = []
  if (details.opens) markers.push({ day: kenyaDay(details.opens), label: "Registration opens" })
  if (details.closes) {
    const closes = kenyaDay(details.closes)
    if (showCountdown) markers.push({ day: addDays(closes, -14), label: "Countdown starts" })
    markers.push({ day: closes, label: "Registration closes" })
  }
  return markers
}

// Keeps the days from `from` to `to` (both optional, "yyyy-MM-dd", inclusive).
export const daysInRange = (days: TrendDay[], from: string | null, to: string | null) =>
  days.filter((entry) => (!from || entry.day >= from) && (!to || entry.day <= to))

export type WhenChoice = "all" | "today" | "7d" | "30d" | "custom"
export const whenChoices: { value: WhenChoice; label: string }[] = [
  { value: "all", label: "All time" },
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "custom", label: "Custom range" },
]

// The first and last day ("yyyy-MM-dd", Kenya days) a When choice covers, as the audit log's When filter does: the last 7 days include today.
export function whenBounds(when: WhenChoice, custom: { from: string | null; to: string | null }, today: string): { from: string | null; to: string | null } {
  if (when === "today") return { from: today, to: null }
  if (when === "7d") return { from: addDays(today, -6), to: null }
  if (when === "30d") return { from: addDays(today, -29), to: null }
  if (when === "custom") return { from: custom.from, to: custom.to ?? custom.from }
  return { from: null, to: null }
}

// The Monday of the week a day is in ("yyyy-MM-dd").
export function weekStart(day: string): string {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay() // 0 is Sunday
  return addDays(day, -((weekday + 6) % 7))
}

// Adds the days up by week; each entry is named by the Monday it starts on.
export function weeklyTrend(days: TrendDay[]): TrendDay[] {
  const weeks = new Map<string, TrendDay>()
  for (const entry of days) {
    const start = weekStart(entry.day)
    const week = weeks.get(start) ?? { day: start, natural: 0, discounted: 0, walkIn: 0, total: 0 }
    week.natural += entry.natural
    week.discounted += entry.discounted
    week.walkIn += entry.walkIn
    week.total += entry.total
    weeks.set(start, week)
  }
  return [...weeks.values()].sort((a, b) => a.day.localeCompare(b.day))
}

// The line for the camper limit is drawn only once registrations are a real share of it; before that it would squash the chart flat.
export const showLimitLine = (registered: number, limit: number) => limit > 0 && registered >= limit * 0.4
