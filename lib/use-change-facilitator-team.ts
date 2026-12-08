import * as React from "react"
import { toast } from "sonner"
import { demoChangeFacilitatorTeam } from "@/lib/demo/demo-move"
import type { ChangeDraft, ChangeTarget } from "@/lib/change-facilitator-team"
import { liveMode } from "@/lib/supabase"
import { useAction } from "@/lib/use-action"
import type { rpcOk as rpcCall } from "@/lib/api"

// Changing a facilitator's team and camp, shared by the dashboard roster and the Facilitators report: which facilitator is being changed, and what
// confirming does. The database is asked first (when it is connected); a refused change says why and changes nothing. `afterChange` is how the
// screen reads the records again (the dashboard already does that on every call).
export function useChangeFacilitatorTeam({
  rpcOk,
  afterChange,
}: {
  rpcOk: (...args: Parameters<typeof rpcCall>) => Promise<unknown>
  afterChange?: () => void | Promise<void>
}) {
  const [changing, setChanging] = React.useState<ChangeTarget | null>(null)
  const { pending, run } = useAction()
  const confirmChange = async (draft: ChangeDraft) => {
    if (!changing) return
    const ok = await run(async () => {
      if (liveMode) await rpcOk("change_facilitator_team", { facilitator: changing.id, team: draft.team, serving: draft.serving })
      else demoChangeFacilitatorTeam(changing.id, draft)
      await afterChange?.()
    }, "change their team")
    if (!ok) return
    setChanging(null)
    toast.success(`${changing.name}'s team successfully changed`)
  }
  return { changing, setChanging, confirmChange, changePending: pending }
}
