"use client"

import { Button } from "@/ui/button"
import { Dialog, DialogContent, DialogFooter } from "@/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select"
import { Field } from "@/components/common/field"
import { LoadingButton } from "@/components/common/loading-button"
import { DialogTop } from "@/components/users-and-roles/users-roles-dialogs"
import type { ChangeDraft, ChangeTarget, ServingChoice } from "@/lib/change-facilitator-team"
import { useResetState } from "@/lib/use-reset-state"

// Changing a facilitator's team and the camp they serve (Super admin only). It starts on what they have now, and the button stays off until
// something is different. It only shows what it is given; what confirming does stays with the screen, which passes it in as onConfirm.
export function ChangeFacilitatorTeamDialog({
  target,
  teams,
  campOptions,
  pending,
  onClose,
  onConfirm,
}: {
  target: ChangeTarget | null
  teams: string[]
  campOptions: ServingChoice[]
  pending: boolean
  onClose: () => void
  onConfirm: (draft: ChangeDraft) => void
}) {
  // While the dialog fades out after a change, `target` is already gone; it keeps showing the person it opened with until it has closed.
  const [shown] = useResetState(target?.name ?? "", target)
  const [team, setTeam] = useResetState(target?.team ?? "", target)
  const [serving, setServing] = useResetState(target?.camp ?? "", target)
  const changed = target !== null && (team !== target.team || serving !== target.camp)
  // A team that has since been removed from Users and roles still shows for the person who is in it.
  const teamChoices = target && !teams.includes(target.team) && target.team !== "" ? [...teams, target.team] : teams

  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
        <DialogTop
          title="Change team"
          description={
            <>
              Change the team <strong className="text-foreground">{shown}</strong> serves in, and whether they serve one camp or both.
            </>
          }
          onClose={onClose}
          closeLabel="Close change team"
        />
        <div className="flex flex-col gap-4 pt-4">
          <Field label="Team">
            <Select value={team} onValueChange={setTeam}>
              <SelectTrigger className="w-full bg-input/50">
                <SelectValue placeholder="Choose a team" />
              </SelectTrigger>
              <SelectContent>
                {teamChoices.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Serving">
            <Select value={serving} onValueChange={setServing}>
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
        </div>
        <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
          <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton
            type="button"
            pending={pending}
            loadingLabel="Saving..."
            disabled={!changed}
            onClick={() => {
              if (changed) onConfirm({ team, serving: serving as ServingChoice })
            }}
          >
            Save changes
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
