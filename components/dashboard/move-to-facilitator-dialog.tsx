"use client"

import { Button } from "@/ui/button"
import { Dialog, DialogContent, DialogFooter } from "@/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select"
import { Field } from "@/components/common/field"
import { LoadingButton } from "@/components/common/loading-button"
import { DialogTop } from "@/components/users-and-roles/users-roles-dialogs"
import { formatNumber } from "@/lib/format"
import type { MoveDraft } from "@/lib/move-to-facilitator"
import type { RosterCamper } from "@/lib/roster-camper"
import { useResetState } from "@/lib/use-reset-state"

// Moving a camper to the facilitators (Super admin only): which team they join, which camp they serve and their Mavuno campus. It only shows
// what it is given; what confirming does stays with the dashboard, which passes it in as onConfirm.
export function MoveToFacilitatorDialog({
  camper,
  carriedFee,
  teams,
  campOptions,
  campuses,
  pending,
  onClose,
  onConfirm,
}: {
  camper: RosterCamper | null
  carriedFee: number
  teams: string[]
  campOptions: MoveDraft["serving"][]
  campuses: string[]
  pending: boolean
  onClose: () => void
  onConfirm: (draft: MoveDraft) => void
}) {
  // While the dialog fades out after a move, `camper` is already gone; it keeps showing the person and fee it opened with until it has closed.
  const [shown] = useResetState({ name: camper?.name ?? "", carriedFee }, camper)
  // A camper from outside Mavuno has no Mavuno campus yet, so the field starts empty for them; facilitators always belong to one.
  const startingCampus = camper && campuses.includes(camper.campus) ? camper.campus : ""
  const startingCamp = camper && campOptions.includes(camper.camp as MoveDraft["serving"]) ? (camper.camp as MoveDraft["serving"]) : ""
  const [team, setTeam] = useResetState("", camper)
  const [serving, setServing] = useResetState<MoveDraft["serving"] | "">(startingCamp, camper)
  const [campus, setCampus] = useResetState(startingCampus, camper)
  const valid = team !== "" && serving !== "" && campus !== ""

  return (
    <Dialog open={camper !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
        <DialogTop
          title="Move to facilitators"
          description={
            <>
              <strong className="text-foreground">{shown.name}</strong> stops being a camper and joins the facilitators.{" "}
              {shown.carriedFee === 0 ? (
                "They paid nothing as a camper, so their facilitator fee is waived."
              ) : (
                <>The KES {formatNumber(shown.carriedFee)} they paid as a camper counts as their full facilitator fee.</>
              )}
            </>
          }
          onClose={onClose}
          closeLabel="Close move to facilitators"
        />
        <div className="flex flex-col gap-4 pt-4">
          <Field label="Team">
            <Select value={team} onValueChange={setTeam}>
              <SelectTrigger className="w-full bg-input/50">
                <SelectValue placeholder="Choose a team" />
              </SelectTrigger>
              <SelectContent>
                {teams.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Serving">
            <Select value={serving} onValueChange={(next) => setServing(next as MoveDraft["serving"])}>
              <SelectTrigger className="w-full bg-input/50">
                <SelectValue placeholder="Choose a camp" />
              </SelectTrigger>
              <SelectContent>
                {campOptions.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option === "Both" ? "Both camps" : option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Campus">
            <Select value={campus} onValueChange={setCampus}>
              <SelectTrigger className="w-full bg-input/50">
                <SelectValue placeholder="Choose their Mavuno campus" />
              </SelectTrigger>
              <SelectContent>
                {campuses.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
        <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
          <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton
            type="button"
            pending={pending}
            loadingLabel="Moving..."
            disabled={!valid}
            onClick={() => {
              if (valid) onConfirm({ team, serving, campus })
            }}
          >
            Move to facilitators
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
