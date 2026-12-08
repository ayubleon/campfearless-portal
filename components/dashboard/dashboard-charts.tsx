"use client"

import * as React from "react"
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card"
import { Switch } from "@/ui/switch"
import { chartPalette, noShowColor } from "@/lib/chart-colors"
import { softCardGradient } from "@/lib/card-gradient"
import { cn } from "@/lib/utils"

const COLORS = chartPalette

// Recharts draws a donut over 1500 ms by default, which feels slow on a screen staff open many times a day.
const DONUT_ANIMATION_MS = 800

type DonutDatum = { name: string; value: number; color?: string }

// The gender chart can show the campers on site (checked in) or everyone registered. The choice is kept outside the component: saving or
// checking someone in refreshes the data and rebuilds the screen, which would otherwise put the chart back on its first view.
let rememberedGenderView: "checked-in" | "registered" = "checked-in"

export function GenderDonutCard({
  stats,
}: {
  stats: { male: number; female: number; present: number; registeredMale: number; registeredFemale: number; registered: number }
}) {
  const [view, setView] = React.useState(rememberedGenderView)
  const registered = view === "registered"
  return (
    <DonutCard
      title={registered ? "Registered campers by gender" : "Checked-in campers by gender"}
      description={registered ? "A summary of male and female campers registered." : "A summary of male and female campers on site."}
      data={
        registered
          ? [
              { name: "Male", value: stats.registeredMale },
              { name: "Female", value: stats.registeredFemale },
            ]
          : [
              { name: "Male", value: stats.male },
              { name: "Female", value: stats.female },
            ]
      }
      centerValue={String(registered ? stats.registered : stats.present)}
      centerLabel={registered ? "Registered" : "Present"}
      labels={["Male:", "Female:"]}
      action={
        <Switch
          size="sm"
          checked={registered}
          title={
            registered ? "Showing registered campers. Switch to show checked-in campers." : "Showing checked-in campers. Switch to show registered campers."
          }
          aria-label="Show registered campers by gender instead of checked-in campers"
          onCheckedChange={(next) => {
            rememberedGenderView = next ? "registered" : "checked-in"
            setView(rememberedGenderView)
          }}
        />
      }
    />
  )
}

// The attendance chart can show campers or facilitators, remembered outside the component for the same reason as the gender view.
let rememberedAttendanceView: "campers" | "facilitators" = "campers"

type AttendanceStats = {
  registered: number
  onlineCheckedIn: number
  pendingArrivals: number
  noShows: number
  showsNoShows: boolean
  walkIn: number
  facilitators: number
  facilitatorsCheckedIn: number
  facilitatorsPendingArrivals: number
  facilitatorsNoShows: number
}

// Both attendance charts answer "who arrived?": someone who checked in and later checked out still counts as checked in, so the chart reads the
// same before and after camp closes. Who is on site right now is the gender chart's Present figure and the Quick summary.
export function AttendanceDonutCard({ stats }: { stats: AttendanceStats }) {
  const [view, setView] = React.useState(rememberedAttendanceView)
  const showFacilitators = view === "facilitators"
  return showFacilitators ? (
    <DonutCard
      title="Facilitators attendance"
      description="Facilitators by check-in status."
      data={[
        { name: "Checked in", value: stats.facilitatorsCheckedIn },
        { name: "Pending arrivals", value: stats.facilitatorsPendingArrivals },
        ...(stats.showsNoShows ? [{ name: "No-shows", value: stats.facilitatorsNoShows, color: noShowColor }] : []),
      ]}
      centerValue={String(stats.facilitators)}
      centerLabel="Registered"
      labels={["Checked in:", "Pending arrivals:", "No-shows:"]}
      action={<AttendanceSwitch showFacilitators={showFacilitators} onChange={setView} />}
    />
  ) : (
    <DonutCard
      title="Campers attendance"
      description="Campers by check-in status."
      data={[
        { name: "Online checked in", value: stats.onlineCheckedIn },
        { name: "Pending arrivals", value: stats.pendingArrivals },
        { name: "Walk in", value: stats.walkIn },
        ...(stats.showsNoShows ? [{ name: "No-shows", value: stats.noShows, color: noShowColor }] : []),
      ]}
      centerValue={String(stats.registered)}
      centerLabel="Registered"
      labels={["Online checked in:", "Pending arrivals:", "Walk in:", "No-shows:"]}
      action={<AttendanceSwitch showFacilitators={showFacilitators} onChange={setView} />}
    />
  )
}

function AttendanceSwitch({ showFacilitators, onChange }: { showFacilitators: boolean; onChange: (view: "campers" | "facilitators") => void }) {
  return (
    <Switch
      size="sm"
      checked={showFacilitators}
      title={showFacilitators ? "Showing facilitators. Switch to show campers." : "Showing campers. Switch to show facilitators."}
      aria-label="Show facilitators attendance instead of campers"
      onCheckedChange={(next) => {
        rememberedAttendanceView = next ? "facilitators" : "campers"
        onChange(rememberedAttendanceView)
      }}
    />
  )
}

export function DonutCard({
  title,
  description,
  data,
  centerValue,
  centerLabel,
  labels,
  action,
}: {
  title: string
  description: string
  data: DonutDatum[]
  centerValue: string
  centerLabel: string
  labels: string[]
  action?: React.ReactNode
}) {
  // With every value at zero (nobody checked in yet) a donut draws nothing and looks broken, so it shows one muted ring instead.
  const empty = data.every((item) => item.value === 0)
  return (
    <Card className={cn("relative min-w-0", softCardGradient)}>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      {/* In the corner, not in the header grid, so a control here never takes width from the title and makes it wrap. */}
      {action && <div className="absolute right-4 top-4">{action}</div>}
      <CardContent>
        <div className="relative mx-auto h-56 w-full max-w-xs">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              {/* Keyed by its slices: switching to a set with a different number of slices (campers to facilitators) redraws the ring from the
                  start. Morphing between them left a blank gap where the missing slice would go until the animation caught up. */}
              <Pie
                key={empty ? "empty" : data.map((item) => item.name).join()}
                data={empty ? [{ name: "No data", value: 1 }] : data}
                dataKey="value"
                innerRadius="52%"
                outerRadius="78%"
                strokeWidth={0}
                isAnimationActive={!empty}
                animationDuration={DONUT_ANIMATION_MS}
              >
                {(empty ? [{ name: "No data", value: 1 }] : data).map((entry, index) => (
                  <Cell key={entry.name} fill={empty ? "var(--muted)" : ("color" in entry && entry.color) || COLORS[index % COLORS.length]} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <strong className="text-xl">{centerValue}</strong>
            <span className="text-xs text-muted-foreground">{centerLabel}</span>
          </div>
        </div>
        <div className="flex flex-wrap justify-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
          {data.map((item, index) => (
            <span key={item.name} className="inline-flex items-center gap-1">
              <i className="size-2.5 rounded-full" style={{ backgroundColor: item.color ?? COLORS[index] }} />
              {labels[index]} {item.value}
            </span>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
