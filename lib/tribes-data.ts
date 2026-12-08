import { ApiError, rpcCall, rpcOk } from "@/lib/api"
import { expectShape, tribePlanShape, tribeRemovalShape, tribesStateShape, tribeUndoShape } from "@/lib/answer-shapes"
import { runningCamps, type CampId } from "@/lib/camp-data"
import { demoDismissRemoval, demoMove, demoPlan, demoRemoveTribe, demoSaveTribes, demoTribesState, demoUndoRemoval } from "@/lib/demo/demo-tribes"
import { liveMode } from "@/lib/supabase"
import type { TribeDraft, TribePlan, TribeRemoval, TribesState, TribeUndo } from "@/lib/tribes"

// Reading and changing tribes. With the database connected each call goes to it (the balancing itself is done there, in one step, so it can't disagree
// with check-in); without it, the demo does the placing in the browser (lib/demo/demo-tribes.ts).
export async function loadTribes(): Promise<TribesState> {
  if (!liveMode) return demoTribesState(runningCamps())
  const { data, error } = await rpcCall("tribes_state")
  if (error || !(data as { ok?: boolean } | null)?.ok) throw new Error("Couldn't load the tribes.")
  return expectShape<TribesState>("Tribes", tribesStateShape, data)
}

export type TribeSettings = { spreadCampuses: boolean; spreadSiblings: boolean }

export async function saveTribes(camp: CampId, drafts: TribeDraft[], settings: TribeSettings): Promise<void> {
  if (!liveMode) return demoSaveTribes(camp, drafts, settings)
  await rpcOk("save_tribes", {
    camp,
    tribes: drafts.map((draft) => ({ id: draft.id, name: draft.name.trim(), colour: draft.colour.toLowerCase() })),
    spread_campuses: settings.spreadCampuses,
    spread_siblings: settings.spreadSiblings,
  })
}

export async function copyTribes(camp: CampId): Promise<void> {
  if (!liveMode) throw new ApiError("Copying tribes needs the database, so it isn't available in the demo.")
  await rpcOk("copy_tribes", { camp })
}

// Plans the camp's tribes. With `apply` false nothing is kept: the answer shows what applying would do.
export async function planTribes(camp: CampId, apply: boolean): Promise<TribePlan> {
  if (!liveMode) return demoPlan(camp, apply)
  const { data, error } = await rpcCall("plan_tribes", { camp, apply })
  if (error) throw new Error(error.message)
  const answer = data as { ok?: boolean; message?: string; reason?: string } | null
  if (!answer?.ok) throw new ApiError(answer?.message ?? "The server refused this change.", answer?.reason)
  return expectShape<TribePlan>("Tribe plan", tribePlanShape, data)
}

export async function moveCamperToTribe(attendee: string, tribe: string): Promise<void> {
  if (!liveMode) return demoMove(attendee, tribe)
  await rpcOk("move_to_tribe", { attendee, tribe })
}

// Removes a tribe on camp day and spreads its campers over the others. With `apply` false nothing is kept: the answer shows what applying would do.
export async function removeTribe(tribe: string, apply: boolean): Promise<TribeRemoval> {
  if (!liveMode) return demoRemoveTribe(tribe, apply)
  const { data, error } = await rpcCall("remove_tribe", { tribe, apply })
  if (error) throw new Error(error.message)
  const answer = data as { ok?: boolean; message?: string; reason?: string } | null
  if (!answer?.ok) throw new ApiError(answer?.message ?? "The server refused this change.", answer?.reason)
  return expectShape<TribeRemoval>("Tribe removal", tribeRemovalShape, data)
}

// Brings a removed tribe back and puts its campers back, except those moved by hand since.
export async function undoTribeRemoval(removal: string): Promise<TribeUndo> {
  if (!liveMode) return demoUndoRemoval(removal)
  const { data, error } = await rpcCall("undo_tribe_removal", { removal })
  if (error) throw new Error(error.message)
  const answer = data as { ok?: boolean; message?: string; reason?: string } | null
  if (!answer?.ok) throw new ApiError(answer?.message ?? "The server refused this change.", answer?.reason)
  return expectShape<TribeUndo>("Tribe undo", tribeUndoShape, data)
}

// Takes the removed tribe's note off the page for good; after this the removal can't be undone.
export async function dismissTribeRemoval(removal: string): Promise<void> {
  if (!liveMode) return demoDismissRemoval(removal)
  await rpcOk("dismiss_tribe_removal", { removal })
}
