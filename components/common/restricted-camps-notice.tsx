import { format } from "date-fns"
import { campRecord, opensIn, type CampId } from "@/lib/camp-data"

// Says which running camps are still off limits before their own camp day (migration 0054), for a screen whose table still has
// other data to show alongside them. `message` is the sentence that follows "<camp> opens in N days.".
export function RestrictedCampsNotice({ camps, message }: { camps: CampId[]; message: string }) {
  if (camps.length === 0) return null
  return (
    <div className="flex flex-col gap-1 rounded-2xl border bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
      {camps.map((camp) => (
        <p key={camp}>
          {camp} opens {opensIn(camp)}. {message}
        </p>
      ))}
    </div>
  )
}

// The same clean message the dashboard roster shows when a camp is restricted (components/dashboard/roster-card.tsx), for a table whose
// rows are empty only because every camp it could show is still off limits: in place of a generic "nothing matches" row, not
// alongside one. No box of its own: the call site is already inside one (a table cell, a card).
export function RestrictedTableMessage({ camps }: { camps: CampId[] }) {
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <p className="text-base font-semibold">Access to the system will be granted on camp day.</p>
      {camps.map((camp) => {
        const campStart = campRecord(camp).details.campStart
        return (
          <p key={camp} className="text-sm text-muted-foreground tabular-nums">
            {camp} opens {opensIn(camp)}
            {campStart ? `, ${format(campStart, "d MMM yyyy")}` : ""}.
          </p>
        )
      })}
    </div>
  )
}
