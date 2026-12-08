"use client"

import * as React from "react"
import { IconPlus, IconX } from "@tabler/icons-react"
import { toast } from "sonner"

import { ColourPicker } from "@/components/tribes/colour-picker"
import { LoadingButton } from "@/components/common/loading-button"
import { useAction } from "@/lib/use-action"
import { copyTribes, saveTribes } from "@/lib/tribes-data"
import {
  alikeColours,
  draftsOf,
  maxTribes,
  minTribes,
  newTribeDraft,
  startingDrafts,
  tribeNameMaxLength,
  tribeSetupProblem,
  tagsChangedBy,
  type CampTribes,
  type TribeDraft,
  type TribeStanding,
} from "@/lib/tribes"
import { Button } from "@/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog"
import { Input } from "@/ui/input"
import { Switch } from "@/ui/switch"

// The form for a camp's tribes: how many, their names and colours, and how campers are spread. Saved only when Save is pressed.
// It starts from what is saved, so whoever shows it mounts it fresh each time (the dialog only while open).
// A tribe that is already saved is removed through its own confirmation (`onRemoveSaved`), because its campers have to be moved; one that is only a draft just goes.
function TribesSetupForm({
  camp,
  onSaved,
  onDone,
  onRemoveSaved,
}: {
  camp: CampTribes
  onSaved: () => Promise<void>
  onDone?: () => void
  onRemoveSaved?: (tribe: TribeStanding) => void
}) {
  const [drafts, setDrafts] = React.useState<TribeDraft[]>(() => (camp.tribes.length === 0 ? startingDrafts() : draftsOf(camp.tribes)))
  const [spreadCampuses, setSpreadCampuses] = React.useState(camp.spreadCampuses)
  const [spreadSiblings, setSpreadSiblings] = React.useState(camp.spreadSiblings)
  const { pending, run } = useAction()
  const copying = useAction()
  const [tagsConfirmed, setTagsConfirmed] = React.useState(false)

  const problem = tribeSetupProblem(drafts)
  const alike = problem === "" ? alikeColours(drafts) : null
  const tagsAtRisk = tagsChangedBy(drafts, camp.tribes)
  const change = (index: number, patch: Partial<TribeDraft>) => {
    setTagsConfirmed(false)
    setDrafts((current) => current.map((draft, at) => (at === index ? { ...draft, ...patch } : draft)))
  }

  const save = async () => {
    if (tagsAtRisk.campers > 0 && !tagsConfirmed) {
      setTagsConfirmed(true)
      return
    }
    const saved = await run(async () => {
      await saveTribes(camp.camp, drafts, { spreadCampuses, spreadSiblings })
      await onSaved()
    }, "save the tribes")
    if (!saved) return
    toast.success("Tribes saved")
    onDone?.()
  }
  const copyFromLastEdition = async () => {
    const copied = await copying.run(async () => {
      await copyTribes(camp.camp)
      await onSaved()
    }, "copy the tribes")
    if (!copied) return
    toast.success("Tribes copied from the last edition")
    onDone?.()
  }

  return (
    <div className="flex flex-col gap-6">
      {camp.canCopy && (
        <div className="flex flex-col items-start gap-2 rounded-[calc(var(--card-radius)-0.25rem)] bg-muted/40 p-4 text-sm">
          <span>An earlier edition had tribes for {camp.camp}. Start from the same names and colours?</span>
          <LoadingButton type="button" variant="outline" pending={copying.pending} loadingLabel="Copying..." onClick={copyFromLastEdition}>
            Copy from the last edition
          </LoadingButton>
        </div>
      )}

      <div className="flex flex-col gap-3">
        {drafts.map((draft, index) => {
          const savedTribe = camp.tribes.find((tribe) => tribe.id === draft.id)
          const removeDisabled = savedTribe ? camp.tribes.length <= minTribes : drafts.length <= minTribes
          const remove = () => (savedTribe ? onRemoveSaved?.(savedTribe) : setDrafts((current) => current.filter((_, at) => at !== index)))
          return (
            <div key={draft.id ?? `new-${index}`} className="flex items-center gap-2">
              <ColourPicker name={draft.name} colour={draft.colour} onChange={(colour) => change(index, { colour })} />
              <Input
                aria-label={`Name of tribe ${index + 1}`}
                placeholder="Tribe name"
                maxLength={tribeNameMaxLength}
                value={draft.name}
                onChange={(event) => change(index, { name: event.target.value })}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove ${draft.name || `tribe ${index + 1}`}`}
                disabled={removeDisabled || (savedTribe !== undefined && !onRemoveSaved)}
                onClick={remove}
              >
                <IconX />
              </Button>
            </div>
          )
        })}
        <div>
          <Button
            type="button"
            variant="outline"
            disabled={drafts.length >= maxTribes}
            onClick={() => setDrafts((current) => [...current, newTribeDraft(current)])}
          >
            <IconPlus />
            Add a tribe
          </Button>
        </div>
        {problem !== "" && (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        )}
        {alike && (
          <p className="text-sm text-warning">
            {alike[0]} and {alike[1]} have colours that are easy to mix up on a tag.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-4">
        <label className="flex items-center justify-between gap-4 text-sm">
          <span className="flex flex-col">
            <span className="font-medium">Spread each campus across the tribes</span>
            <span className="text-muted-foreground">Friends from one campus end up in different tribes.</span>
          </span>
          <Switch checked={spreadCampuses} onCheckedChange={setSpreadCampuses} aria-label="Spread each campus across the tribes" />
        </label>
        <label className="flex items-center justify-between gap-4 text-sm">
          <span className="flex flex-col">
            <span className="font-medium">Keep families apart</span>
            <span className="text-muted-foreground">Campers with the same emergency contact number go to different tribes.</span>
          </span>
          <Switch checked={spreadSiblings} onCheckedChange={setSpreadSiblings} aria-label="Keep families apart" />
        </label>
      </div>

      {tagsAtRisk.campers > 0 && (
        <p role="alert" className="rounded-[calc(var(--card-radius)-0.25rem)] bg-warning/10 p-3 text-sm text-warning">
          {tagsAtRisk.campers} {tagsAtRisk.campers === 1 ? "camper has" : "campers have"} already been handed a {tagsAtRisk.tribes.join(" or ")} tag. Renaming
          or recolouring means those tags no longer match, and they will need new ones.
        </p>
      )}

      <div className="flex justify-end gap-2">
        {onDone && (
          <Button type="button" variant="outline" onClick={onDone}>
            Cancel
          </Button>
        )}
        <LoadingButton type="button" pending={pending} loadingLabel="Saving..." disabled={problem !== ""} onClick={save}>
          {tagsConfirmed ? "Save anyway" : "Save tribes"}
        </LoadingButton>
      </div>
    </div>
  )
}

// The first time: a camp with no tribes shows the form right on the page.
export function TribesFirstSetup({ camp, onSaved }: { camp: CampTribes; onSaved: () => Promise<void> }) {
  return (
    <section className="flex max-w-xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">Create the tribes of {camp.camp}</h2>
        <p className="text-sm text-muted-foreground">
          Campers are placed in tribes for sports teams and camping areas, and each gets a tag in their tribe's colour. Female and Male campers are balanced
          separately, and ages are spread out, so every tribe has about the same mix.
        </p>
      </div>
      <TribesSetupForm camp={camp} onSaved={onSaved} />
    </section>
  )
}

// Afterwards: the same form in a dialog, opened from "Edit tribes".
export function TribesEditDialog({
  camp,
  open,
  onOpenChange,
  onSaved,
  onRemove,
}: {
  camp: CampTribes
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => Promise<void>
  onRemove: (tribe: TribeStanding) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit the tribes of {camp.camp}</DialogTitle>
          <DialogDescription>
            Campers keep their tribe when you rename or recolour it. Removing a tribe spreads its campers over the other tribes. You'll be asked to confirm
            first.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <TribesSetupForm
            camp={camp}
            onSaved={onSaved}
            onDone={() => onOpenChange(false)}
            onRemoveSaved={(tribe) => {
              onOpenChange(false)
              onRemove(tribe)
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
