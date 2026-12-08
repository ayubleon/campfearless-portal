"use client"

import * as React from "react"
import { format } from "date-fns"
import type { DateRange } from "react-day-picker"
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { FilterTrigger, FilterButton } from "@/components/common/filter-control"
import { CampFilter, EditionFilter, FilterSelect, defaultEditionIds, useEditionRecords, useVisibleCamps } from "@/components/reports/report-filters"
import { FiltersBar, activeFilters } from "@/components/common/filters-bar"
import { InfoTip } from "@/components/camp-setup/setup-card"
import { formatNumber } from "@/lib/format"
import { campRecord } from "@/lib/camp-data"
import { campusLabel, filterCampuses } from "@/lib/campuses"
import { currentEditionIds, editionTitle } from "@/lib/editions"
import { campers } from "@/lib/records"
import {
  dailyTrend,
  daysInRange,
  kenyaDay,
  whenBounds,
  whenChoices,
  peakDay,
  runningTotal,
  showLimitLine,
  trendCampers,
  trendMarkers,
  trendTotals,
  discountKinds,
  weekStart,
  weeklyTrend,
  type TrendDay,
  type DiscountKind,
  type WhenChoice,
} from "@/lib/registration-trend"
import { cn } from "@/lib/utils"
import { softCardGradient } from "@/lib/card-gradient"
import { ToggleGroup, ToggleGroupItem } from "@/ui/toggle-group"
import { Select, SelectContent, SelectItem } from "@/ui/select"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card"
import { Calendar } from "@/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table"
import { registrationColors } from "@/lib/chart-colors"

// Series colours come from the chart palette in the design rules.
const { natural: naturalColor, discounted: discountedColor, walkIn: walkInColor } = registrationColors

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const shortDay = (day: string) => `${Number(day.slice(8))} ${months[Number(day.slice(5, 7)) - 1]}`
const fullDay = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}/${day.slice(0, 4)}`

function TrendTooltip({
  active,
  payload,
  label,
  running,
  weekly,
}: {
  active?: boolean
  payload?: { payload: TrendDay }[]
  label?: string
  running: boolean
  weekly: boolean
}) {
  if (!active || !payload?.length || !label) return null
  const entry = payload[0].payload
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
      <div className="mb-1 font-medium">
        {weekly ? "Week of " : ""}
        {fullDay(label)}
        {running && <span className="font-normal text-muted-foreground"> · total so far</span>}
      </div>
      <div className="flex flex-col gap-0.5 tabular-nums">
        <div className="flex items-center justify-between gap-6">
          <span className="flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ background: naturalColor }} />
            Natural
          </span>
          <span>{entry.natural}</span>
        </div>
        <div className="flex items-center justify-between gap-6">
          <span className="flex items-center gap-2">
            <span className="size-2.5 rounded-full" style={{ background: discountedColor }} />
            Discounted
          </span>
          <span>{entry.discounted}</span>
        </div>
        {entry.walkIn > 0 && (
          <div className="flex items-center justify-between gap-6">
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-full" style={{ background: walkInColor }} />
              Paid walk-ins
            </span>
            <span>{entry.walkIn}</span>
          </div>
        )}
      </div>
    </div>
  )
}

// Two options as one joined group; exactly one is always chosen (a click on the chosen one is ignored).
function Segmented({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: [string, string][] }) {
  return (
    <ToggleGroup type="single" variant="outline" spacing={0} value={value} onValueChange={(next) => next && onChange(next)} aria-label={label}>
      {options.map(([id, text]) => (
        <ToggleGroupItem key={id} value={id}>
          {text}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className={cn("rounded-lg border bg-muted/20 px-4 py-3", softCardGradient)}>
      <div className="text-base font-semibold tabular-nums">{value}</div>
      <div className="text-sm text-muted-foreground">{label}</div>
      {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
    </div>
  )
}

export function RegistrationTrendReport({ loaded }: { loaded: number }) {
  const [fetched, setFetched] = React.useState(0)
  const [editionIds, setEditionIds] = React.useState<string[]>(defaultEditionIds())
  const { camperCamps } = useVisibleCamps()
  const [camps, setCamps] = React.useState<string[]>(camperCamps)
  const [campus, setCampus] = React.useState("all")
  const [kind, setKind] = React.useState<DiscountKind | "all">("all")
  const [when, setWhen] = React.useState<WhenChoice>("all")
  const [range, setRange] = React.useState<DateRange | undefined>()
  const [running, setRunning] = React.useState(false)
  const [weekly, setWeekly] = React.useState(false)
  const day = (date?: Date) => (date ? format(date, "yyyy-MM-dd") : null)
  const loading = useEditionRecords(editionIds, () => setFetched((current) => current + 1))

  const daily = React.useMemo(() => {
    const chosen = trendCampers(campers, { editionIds, camps, campus })
    // An open edition runs on to today, so a quiet stretch at the end shows as a flat line instead of being cut off.
    const today = kenyaDay(new Date())
    const open = editionIds.some((id) => currentEditionIds.includes(id))
    const bounds = whenBounds(when, { from: day(range?.from), to: day(range?.to) }, today)
    return daysInRange(dailyTrend(chosen, open ? today : undefined, kind), bounds.from, bounds.to)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `campers` and `currentEditionIds` are shared lists changed in place, which React cannot see, so `loaded` and `fetched` count the times they were refilled; `day` is left out because it is recreated every render and only formats a date
  }, [editionIds, camps, campus, kind, when, range, loaded, fetched])
  const series = React.useMemo(() => {
    const base = weekly ? weeklyTrend(daily) : daily
    return running ? runningTotal(base) : base
  }, [daily, running, weekly])
  const totals = trendTotals(daily)
  const peakNatural = peakDay(daily, "natural")
  const peakDiscounted = peakDay(daily, "discounted")
  const hasWalkIns = totals.walkIn > 0

  // The camp's own dates are known for the open edition only, and only when one camp is chosen (MYF and MYA have different dates).
  const markers = React.useMemo(() => {
    if (camps.length !== 1 || editionIds.length !== 1 || !currentEditionIds.includes(editionIds[0])) return []
    const record = campRecord(camps[0] as "MYF" | "MYA")
    return record ? trendMarkers(record.details, record.showCountdown) : []
  }, [camps, editionIds])
  const visibleMarkers = markers
    .map((marker) => ({ ...marker, day: weekly ? weekStart(marker.day) : marker.day }))
    .filter((marker) => series.some((entry) => entry.day === marker.day))

  // The camper limit is known for the open edition only: the chosen camps' limits added up.
  const limit = editionIds.every((id) => currentEditionIds.includes(id))
    ? camps.reduce((sum, camp) => sum + (campRecord(camp as "MYF" | "MYA")?.details.camperLimit ?? 0), 0)
    : 0
  const limitLine = running && kind === "all" && when === "all" && showLimitLine(totals.total, limit)

  const reset = () => {
    setEditionIds(defaultEditionIds())
    setCamps(camperCamps)
    setCampus("all")
    setKind("all")
    setWhen("all")
    setRange(undefined)
  }
  const active = activeFilters(
    { editionIds, camps, campus, kind, when },
    { editionIds: defaultEditionIds(), camps: camperCamps, campus: "all", kind: "all", when: "all" }
  )

  return (
    <>
      <FiltersBar active={active} onReset={reset}>
        <EditionFilter value={editionIds} onChange={setEditionIds} />
        <CampFilter value={camps} options={camperCamps} onChange={setCamps} />
        <FilterSelect label="Campus" value={campus} onChange={setCampus} all="All campuses" options={filterCampuses()} labelOf={campusLabel} />
        <Select value={kind} onValueChange={(value) => setKind(value as DiscountKind | "all")}>
          <FilterTrigger aria-label="Discount" active={kind !== "all"} />
          <SelectContent>
            <SelectItem value="all">All discounts</SelectItem>
            {discountKinds.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={when} onValueChange={(value) => setWhen(value as WhenChoice)}>
          <FilterTrigger aria-label="When" active={when !== "all"} />
          <SelectContent>
            {whenChoices.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {when === "custom" && (
          <Popover>
            <PopoverTrigger asChild>
              <FilterButton className="tabular-nums" active={Boolean(range?.from)}>
                <span className="truncate">
                  {range?.from ? `${format(range.from, "dd/MM/yyyy")} – ${format(range.to ?? range.from, "dd/MM/yyyy")}` : "Pick dates"}
                </span>
              </FilterButton>
            </PopoverTrigger>
            <PopoverContent aria-label="Choose date range" className="w-auto overflow-hidden p-0" align="end">
              <Calendar mode="range" selected={range} onSelect={setRange} defaultMonth={range?.from ?? new Date()} disabled={{ after: new Date() }} />
            </PopoverContent>
          </Popover>
        )}
      </FiltersBar>
      <Card className="min-w-0">
        <CardHeader className="max-sm:has-data-[slot=card-action]:grid-cols-1 max-sm:has-data-[slot=card-action]:gap-y-3">
          <CardTitle className="text-base">Registration trend</CardTitle>
          <CardDescription>
            Campers registering each day, natural against discounted. {editionTitle(editionIds)}.{" "}
            <InfoTip label="How the lines are counted">
              Natural: campers who paid the full fee. Discounted: campers who used a discount code (100% or part off) or paid no fee. Paid walk-ins: campers who
              registered and paid at the desk. Days follow Kenya time.
            </InfoTip>
          </CardDescription>
          <CardAction className="flex flex-wrap justify-end gap-x-6 gap-y-3 max-sm:col-start-1 max-sm:row-span-1 max-sm:row-start-3 max-sm:justify-start max-sm:justify-self-start">
            <Segmented
              label="Group by"
              value={weekly ? "week" : "day"}
              onChange={(value) => setWeekly(value === "week")}
              options={[
                ["day", "Day"],
                ["week", "Week"],
              ]}
            />
            <Segmented
              label="Show"
              value={running ? "running" : "daily"}
              onChange={(value) => setRunning(value === "running")}
              options={[
                ["daily", "Daily"],
                ["running", "Running total"],
              ]}
            />
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <Tile
              label="Natural registrations"
              value={String(totals.natural)}
              hint={peakNatural ? `Busiest day ${fullDay(peakNatural.day)} (${peakNatural.count})` : undefined}
            />
            <Tile
              label="Discounted registrations"
              value={String(totals.discounted)}
              hint={peakDiscounted ? `Busiest day ${fullDay(peakDiscounted.day)} (${peakDiscounted.count})` : undefined}
            />
            <Tile label="Discounted as a share of all" value={`${totals.discountedShare}%`} />
            <Tile
              label="Total registered"
              value={String(totals.total)}
              hint={
                [hasWalkIns ? `Includes ${totals.walkIn} paid at the desk` : "", limit > 0 ? `Camper limit ${formatNumber(limit)}` : ""]
                  .filter(Boolean)
                  .join(". ") || undefined
              }
            />
          </div>
          {series.length === 0 ? (
            <p className="rounded-lg border bg-muted/20 px-4 py-10 text-center text-sm text-muted-foreground">
              {loading ? "Loading registrations..." : "No registrations match these filters."}
            </p>
          ) : (
            <>
              <div className="h-72 w-full min-w-0" role="img" aria-label="Chart of natural and discounted registrations">
                <ResponsiveContainer width="100%" height="100%">
                  {running ? (
                    <AreaChart data={series} margin={{ top: 16, right: 16, bottom: 8, left: 8 }}>
                      <CartesianGrid vertical={false} stroke="var(--border)" />
                      <XAxis
                        dataKey="day"
                        tickFormatter={shortDay}
                        tickLine={false}
                        axisLine={{ stroke: "var(--border)" }}
                        minTickGap={32}
                        tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                      />
                      <YAxis
                        allowDecimals={false}
                        tickLine={false}
                        axisLine={false}
                        width={56}
                        tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                        label={{
                          value: running ? "Campers registered so far" : weekly ? "Campers registered that week" : "Campers registered that day",
                          angle: -90,
                          position: "insideLeft",
                          offset: 8,
                          style: { textAnchor: "middle" },
                          fill: "var(--muted-foreground)",
                          fontSize: 12,
                        }}
                      />
                      <Tooltip
                        content={<TrendTooltip running={running} weekly={weekly} />}
                        cursor={{ fill: "var(--muted)", fillOpacity: 0.4, stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
                      />
                      {visibleMarkers.map((marker) => (
                        <ReferenceLine
                          key={marker.label}
                          x={marker.day}
                          stroke="var(--muted-foreground)"
                          strokeDasharray="4 4"
                          label={{ value: marker.label, position: "insideTopLeft", fill: "var(--muted-foreground)", fontSize: 11 }}
                        />
                      ))}
                      {limitLine && (
                        <ReferenceLine
                          y={limit}
                          stroke="var(--muted-foreground)"
                          strokeDasharray="4 4"
                          ifOverflow="extendDomain"
                          label={{ value: "Camper limit", position: "insideBottomRight", fill: "var(--muted-foreground)", fontSize: 11 }}
                        />
                      )}
                      <Area
                        type="linear"
                        dataKey="natural"
                        stackId="reg"
                        stroke={naturalColor}
                        fill={naturalColor}
                        fillOpacity={0.6}
                        strokeWidth={2}
                        isAnimationActive={false}
                      />
                      <Area
                        type="linear"
                        dataKey="discounted"
                        stackId="reg"
                        stroke={discountedColor}
                        fill={discountedColor}
                        fillOpacity={0.6}
                        strokeWidth={2}
                        isAnimationActive={false}
                      />
                      {hasWalkIns && (
                        <Area
                          type="linear"
                          dataKey="walkIn"
                          stackId="reg"
                          stroke={walkInColor}
                          fill={walkInColor}
                          fillOpacity={0.6}
                          strokeWidth={2}
                          isAnimationActive={false}
                        />
                      )}
                    </AreaChart>
                  ) : (
                    <BarChart data={series} margin={{ top: 16, right: 16, bottom: 8, left: 8 }}>
                      <CartesianGrid vertical={false} stroke="var(--border)" />
                      <XAxis
                        dataKey="day"
                        tickFormatter={shortDay}
                        tickLine={false}
                        axisLine={{ stroke: "var(--border)" }}
                        minTickGap={32}
                        tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                      />
                      <YAxis
                        allowDecimals={false}
                        tickLine={false}
                        axisLine={false}
                        width={56}
                        tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                        label={{
                          value: running ? "Campers registered so far" : weekly ? "Campers registered that week" : "Campers registered that day",
                          angle: -90,
                          position: "insideLeft",
                          offset: 8,
                          style: { textAnchor: "middle" },
                          fill: "var(--muted-foreground)",
                          fontSize: 12,
                        }}
                      />
                      <Tooltip
                        content={<TrendTooltip running={running} weekly={weekly} />}
                        cursor={{ fill: "var(--muted)", fillOpacity: 0.4, stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
                      />
                      {visibleMarkers.map((marker) => (
                        <ReferenceLine
                          key={marker.label}
                          x={marker.day}
                          stroke="var(--muted-foreground)"
                          strokeDasharray="4 4"
                          label={{ value: marker.label, position: "insideTopLeft", fill: "var(--muted-foreground)", fontSize: 11 }}
                        />
                      ))}
                      {limitLine && (
                        <ReferenceLine
                          y={limit}
                          stroke="var(--muted-foreground)"
                          strokeDasharray="4 4"
                          ifOverflow="extendDomain"
                          label={{ value: "Camper limit", position: "insideBottomRight", fill: "var(--muted-foreground)", fontSize: 11 }}
                        />
                      )}
                      <Bar dataKey="natural" stackId="reg" fill={naturalColor} maxBarSize={28} isAnimationActive={false} />
                      <Bar dataKey="discounted" stackId="reg" fill={discountedColor} maxBarSize={28} isAnimationActive={false} />
                      {hasWalkIns && <Bar dataKey="walkIn" stackId="reg" fill={walkInColor} maxBarSize={28} isAnimationActive={false} />}
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
              {/* The axis title and the key sit under the chart on the card's own centre line. The chart's built-in axis title centres on the plot area, which the y-axis pushes to the right. */}
              <p className="text-center text-xs text-muted-foreground">{weekly ? "Week starting" : "Date registered"}</p>
              <div className="flex flex-wrap justify-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full" style={{ background: naturalColor }} />
                  Natural
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full" style={{ background: discountedColor }} />
                  Discounted
                </span>
                {hasWalkIns && (
                  <span className="flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full" style={{ background: walkInColor }} />
                    Paid walk-ins
                  </span>
                )}
              </div>
              <div className={cn("max-h-80 overflow-auto rounded-lg border")}>
                <Table>
                  <TableHeader className="sticky top-0 bg-muted/50">
                    <TableRow>
                      <TableHead className="whitespace-nowrap">{weekly ? "Week starting" : "Date"}</TableHead>
                      <TableHead className="whitespace-nowrap text-right">Natural</TableHead>
                      <TableHead className="whitespace-nowrap text-right">Discounted</TableHead>
                      {hasWalkIns && <TableHead className="whitespace-nowrap text-right">Paid walk-ins</TableHead>}
                      <TableHead className="whitespace-nowrap text-right">{running ? "Total so far" : "Total"}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[...series].reverse().map((entry) => (
                      <TableRow key={entry.day} className="hover:bg-muted/50">
                        <TableCell className="whitespace-nowrap tabular-nums">{fullDay(entry.day)}</TableCell>
                        <TableCell className="whitespace-nowrap text-right tabular-nums">{entry.natural}</TableCell>
                        <TableCell className="whitespace-nowrap text-right tabular-nums">{entry.discounted}</TableCell>
                        {hasWalkIns && <TableCell className="whitespace-nowrap text-right tabular-nums">{entry.walkIn}</TableCell>}
                        <TableCell className="whitespace-nowrap text-right font-medium tabular-nums">{entry.total}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </>
  )
}
