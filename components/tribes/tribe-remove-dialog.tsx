"use client"

import * as React from "react"
import { toast } from "sonner"

import { LoadingButton } from "@/components/common/loading-button"
import { TribeLabel } from "@/components/tribes/tribe-label"
import { removeTribe } from "@/lib/tribes-data"
import type { TribeRemoval, TribeStanding } from "@/lib/tribes"
import { useAction } from "@/lib/use-action"
import { Button } from "@/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

// What is inside the dialog; mounted fresh for each tribe, so its preview always starts empty.
function RemoveTribeContent({
  tribe,
  onOpenChange,
  onRemoved,
}: {
  tribe: TribeStanding
  onOpenChange: (open: boolean) => void
  onRemoved: (removal: TribeRemoval) => Promise<void>
}) {
  const [preview, setPreview] = React.useState<TribeRemoval | null>(null)
  const [failed, setFailed] = React.useState(false)
  const { pending, run } = useAction()

  React.useEffect(() => {
    let stale = false
    removeTribe(tribe.id, false)
      .then((answer) => {
        if (!stale) setPreview(answer)
      })
      .catch(() => {
        if (!stale) setFailed(true)
      })
    return () => {
      stale = true
    }
  }, [tribe.id])

  const confirm = async () => {
    const done = await run(async () => {
      const removal = await removeTribe(tribe.id, true)
      await onRemoved(removal)
      toast.success(`${tribe.name} removed. ${plural(removal.moved.length, "camper", "campers")} moved to the other tribes.`)
    }, "remove the tribe")
    if (done) onOpenChange(false)
  }

  const camperCount = tribe.girls + tribe.boys
  return (
    <>
      <DialogHeader>
        <DialogTitle>Remove {tribe.name}?</DialogTitle>
        <DialogDescription>
          {camperCount === 0
            ? `Nobody is in ${tribe.name} yet.`
            : `${plural(camperCount, "camper is", "campers are")} in ${tribe.name}. They'll be spread evenly over the other tribes.`}
        </DialogDescription>
      </DialogHeader>

      {failed && (
        <p role="alert" className="text-sm text-destructive">
          Couldn't check what would happen. Close this and try again.
        </p>
      )}
      {!failed && preview === null && <p className="text-sm text-muted-foreground">Checking what would happen...</p>}
      {preview && (
        <div className="flex flex-col gap-4 text-sm">
          {preview.arrivedCount > 0 && (
            <p role="alert" className="rounded-[calc(var(--card-radius)-0.25rem)] bg-warning/10 p-3 text-warning">
              {plural(preview.arrivedCount, "camper has", "campers have")} already arrived and {preview.arrivedCount === 1 ? "holds" : "hold"} a {tribe.name}{" "}
              tag. They will need a new tag; you will get a list of who to swap.
            </p>
          )}
          <ul className="flex flex-col gap-1.5" aria-label="How the other tribes will stand">
            {preview.tribes.map((remaining) => (
              <li key={remaining.id} className="flex items-center justify-between gap-4">
                <TribeLabel name={remaining.name} colour={remaining.colour} />
                <span className="text-muted-foreground">{plural(remaining.girls + remaining.boys, "camper", "campers")}</span>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground">If this was a mistake, press Undo on the note that appears on the Tribes page.</p>
        </div>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <LoadingButton type="button" variant="destructive" pending={pending} loadingLabel="Removing..." disabled={preview === null} onClick={confirm}>
          Remove {tribe.name}
        </LoadingButton>
      </DialogFooter>
    </>
  )
}

// Camp-day removal of a tribe. It first shows what would happen (the preview is worked out by the server, by the same rules as the real thing), then
// removes the tribe and spreads its campers over the rest when confirmed. The note left on the page (with Undo) is the way back, and the warning here says so.
export function TribeRemoveDialog({
  tribe,
  onOpenChange,
  onRemoved,
}: {
  tribe: TribeStanding | null
  onOpenChange: (open: boolean) => void
  onRemoved: (removal: TribeRemoval) => Promise<void>
}) {
  return (
    <Dialog open={tribe !== null} onOpenChange={onOpenChange}>
      <DialogContent>{tribe && <RemoveTribeContent key={tribe.id} tribe={tribe} onOpenChange={onOpenChange} onRemoved={onRemoved} />}</DialogContent>
    </Dialog>
  )
}
