import { campRecord, type CampId } from "@/lib/camp-data"
import type { Camper } from "@/lib/records"

// Moving a camper to the facilitators (migration 0068): the choices the Super admin makes, and who can be moved. The database checks all of
// this again; these only decide what the screen offers.
export type MoveDraft = { team: string; serving: CampId | "Both"; campus: string }

// Any camper can be moved, whatever their age (an MYF camper under 18 may end up serving too, migration 0081) and whether or not they have
// checked in (migration 0083): one who has arrives as a facilitator who is checked in. Someone who has already left camp can't be moved. The
// facilitator sign-up keeps its own 18-or-older rule.
export const canBeMoved = (person: { role: "Camper" | "Facilitator" }, status: string) =>
  person.role === "Camper" && (status === "Registered" || status === "Checked in")

// What they were expected to pay as a camper, the same sum the database carries over: nothing for a waiver, the walk-in fee, or the online fee
// less any discount code. It becomes their whole facilitator fee.
export const camperFee = (camper: Pick<Camper, "camp" | "channel" | "waiver" | "discountPercent">) => {
  if (camper.waiver) return 0
  const fees = campRecord(camper.camp).details
  if (camper.channel === "Walk-in") return fees.walkInFee
  return Math.floor((fees.onlineFee * (100 - (camper.discountPercent ?? 0)) + 50) / 100)
}
