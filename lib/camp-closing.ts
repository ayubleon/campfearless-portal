import { format } from "date-fns"
import { campRecords, type CampId } from "@/lib/camp-data"
import { kenyaNow } from "@/lib/closing-time"

// A closed camp is one a Super admin closed after its days (database migration 0084). Everyone still checked in was checked out, and from then
// on only a Super admin can change attendance there. These read the camp records, which the database fills in when the portal loads.

// Is the camp closed for this person? A facilitator serving both camps is still serving the other one, so for them it is closed only once
// every camp that runs has closed. `serving` is a camper's camp or a facilitator's choice: "MYF", "MYA" or "Both".
export function campClosedFor(serving: string): boolean {
  if (serving === "Both") {
    const running = campRecords.filter((record) => record.runs)
    return running.length > 0 && running.every((record) => record.campClosed)
  }
  return campRecords.find((record) => record.id === serving)?.campClosed ?? false
}

export const closedCampIds = (): CampId[] => campRecords.filter((record) => record.runs && record.campClosed).map((record) => record.id)

// Someone who never checked in at a camp that has closed is a no-show. Their record stays Registered; only what the roster says changes.
export const noShowLabel = "No-show"
export const shownStatus = (status: string, serving: string) => (status === "Registered" && campClosedFor(serving) ? noShowLabel : status)

// "Close camp" opens on the camp's last day, Kenya time, and stays available after it so a forgotten close can still be done. Before that it is
// greyed out: ending a camp early means changing its end date first. A camp with no end date yet can't be closed. The database does not enforce
// this, so a Super admin always has a way out in an emergency.
export const canCloseCamp = (campEnd: Date | null, nowKenya: string = kenyaNow()) => campEnd !== null && nowKenya.slice(0, 10) >= format(campEnd, "yyyy-MM-dd")

// After a camp closes, attendance there is changed by a Super admin only.
export const attendanceLocked = (serving: string, isSuperAdmin: boolean) => campClosedFor(serving) && !isSuperAdmin
