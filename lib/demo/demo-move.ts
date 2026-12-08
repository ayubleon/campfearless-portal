import * as React from "react"
import { ApiError } from "@/lib/api"
import { campers, facilitators } from "@/lib/records"
import { camperFee, type MoveDraft } from "@/lib/move-to-facilitator"
import type { ChangeDraft } from "@/lib/change-facilitator-team"

// The demo's stand-in for move_camper_to_facilitator (migration 0068): it changes the sample records in the browser, with the same rules and
// the same fee, and tells the screens to read them again. Nothing is stored; a refresh starts over.

let version = 0
const listeners = new Set<() => void>()
export const useDemoMoveVersion = () =>
  React.useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    () => version,
    () => version
  )

// `status` is what the roster shows for them now (a check-in made on screen isn't in the sample records).
export function demoMoveToFacilitator(camperId: string, draft: MoveDraft, status: string) {
  const index = campers.findIndex((camper) => camper.id === camperId)
  if (index === -1) throw new ApiError("That camper wasn't found.")
  const camper = campers[index]
  if (status === "Checked out") throw new ApiError(`${camper.firstName} ${camper.lastName} has already left camp, so they can't be moved.`)
  const carriedFee = camperFee(camper)
  campers.splice(index, 1)
  facilitators.push({
    id: `moved-${camper.id}`,
    editionId: camper.editionId,
    firstName: camper.firstName,
    lastName: camper.lastName,
    age: camper.age,
    gender: camper.gender,
    phone: camper.phone,
    team: draft.team,
    camp: draft.serving,
    campus: draft.campus,
    contact: camper.contact,
    status: status === "Checked in" ? "Checked in" : "Registered",
    medical: camper.medical,
    feeWaived: carriedFee === 0,
    carriedFee,
    paymentId: camper.paymentId,
    registeredAt: new Date().toISOString(),
  })
  version += 1
  listeners.forEach((listener) => listener())
}

// The demo's stand-in for change_facilitator_team (migration 0071): a facilitator's team and camp change in the browser, and the screens read them again.
export function demoChangeFacilitatorTeam(facilitatorId: string, draft: ChangeDraft) {
  const facilitator = facilitators.find((entry) => entry.id === facilitatorId)
  if (!facilitator) throw new ApiError("That facilitator wasn't found.")
  if (facilitator.team === draft.team && facilitator.camp === draft.serving) throw new ApiError("Nothing has changed.")
  facilitator.team = draft.team
  facilitator.camp = draft.serving
  version += 1
  listeners.forEach((listener) => listener())
}
