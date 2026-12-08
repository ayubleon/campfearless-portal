import type { CampId } from "@/lib/camp-data"

// Changing a registered facilitator's team and the camp they serve (migration 0071): the person being changed and the choices a Super admin makes.
// The database checks all of this again (the team, a camp that is running and has a spot); these only decide what the screen offers.
export type ServingChoice = CampId | "Both"
export type ChangeDraft = { team: string; serving: ServingChoice }
export type ChangeTarget = { id: string; name: string; team: string; camp: string }

// The camps a facilitator can be set to serve: every running camp, or both when both run. The camp they serve now is always listed, so the
// form can show where they are even when that camp is no longer running.
export const servingChoices = (running: CampId[], current: string): ServingChoice[] => {
  const offered: ServingChoice[] = running.length > 1 ? [...running, "Both"] : [...running]
  return current !== "" && !offered.includes(current as ServingChoice) ? [...offered, current as ServingChoice] : offered
}
