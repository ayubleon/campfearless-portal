import { ApiError, rpcCall } from "@/lib/api"
import { expectShape, rosterShape } from "@/lib/answer-shapes"
import type { Camper, Facilitator } from "@/lib/records"

// The open edition's roster from the database (roster_records), in the shape lib/records.ts uses, so the dashboard's counts and tables
// work on it unchanged. A role without view-medical gets empty medical notes from the server.
export type LiveRoster = { editionId: string | null; editionName: string | null; campers: Camper[]; facilitators: Facilitator[] }

export async function loadRoster(): Promise<LiveRoster> {
  const { data, error } = await rpcCall("roster_records")
  if (error) throw new Error(error.message)
  const answer = data as {
    ok: boolean
    message?: string
    editionId: string | null
    editionName: string | null
    campers: (Omit<Camper, "waiver"> & { waiver: { issuedAt: string; issuedById: string | null; source: "Walk-in" | "In advance" } | null })[]
    facilitators: Facilitator[]
  }
  if (!answer?.ok) throw new ApiError(answer?.message ?? "You don't have access to the dashboard.")
  expectShape("The roster", rosterShape, answer)
  return {
    editionId: answer.editionId,
    editionName: answer.editionName,
    campers: answer.campers.map((camper) => ({ ...camper, waiver: camper.waiver ? { ...camper.waiver, issuedAt: new Date(camper.waiver.issuedAt) } : null })),
    facilitators: answer.facilitators,
  }
}

// What version the data is at, a few bytes instead of the whole roster (roster_version, migration 0017). It changes whenever anything the dashboard shows
// is written. Null when the database can't say (the function isn't there yet, or the call failed): the dashboard then falls back to downloading on a timer.
export async function loadRosterVersion(): Promise<string | null> {
  try {
    const { data, error } = await rpcCall("roster_version")
    const answer = data as { ok?: boolean; version?: string } | null
    if (error || !answer?.ok || typeof answer.version !== "string") return null
    return answer.version
  } catch {
    return null
  }
}
