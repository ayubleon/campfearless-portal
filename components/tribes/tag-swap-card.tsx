"use client"

import { IconX } from "@tabler/icons-react"
import { toast } from "sonner"

import { LoadingButton } from "@/components/common/loading-button"
import { TribeLabel } from "@/components/tribes/tribe-label"
import type { TribeRemovalNote } from "@/lib/tribes"
import { dismissTribeRemoval, undoTribeRemoval } from "@/lib/tribes-data"
import { useAction } from "@/lib/use-action"
import { Button } from "@/ui/button"

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

// After a tribe was removed: how many campers moved, and the ones who already hold its tag and must swap it, with the old and the new tribe. It stays on the
// page (for everyone, on every device) until someone dismisses it. Undo brings the tribe back; dismissing makes the removal final.
export function TagSwapCard({ note, canManage, onChanged }: { note: TribeRemovalNote; canManage: boolean; onChanged: () => Promise<void> }) {
  const undoing = useAction()
  const dismissing = useAction()

  const undo = async () => {
    await undoing.run(async () => {
      const { restoredArrived, notRestored } = await undoTribeRemoval(note.id)
      await onChanged()
      toast.success(`${note.removed} is back.`, {
        description:
          [
            restoredArrived > 0 ? `${plural(restoredArrived, "camper who has", "campers who have")} arrived should get the ${note.removed} tag back.` : "",
            notRestored > 0 ? `${plural(notRestored, "camper was", "campers were")} moved by hand since, so they stayed where they are.` : "",
          ]
            .filter(Boolean)
            .join(" ") || undefined,
      })
    }, "undo the removal")
  }
  const dismiss = async () => {
    await dismissing.run(async () => {
      await dismissTribeRemoval(note.id)
      await onChanged()
    }, "dismiss this")
  }

  return (
    <section aria-label={`${note.removed} was removed`} className="flex flex-col gap-3 rounded-[var(--card-radius)] bg-warning/10 p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-sm font-semibold">
            {note.removed} was removed: {plural(note.moved, "camper", "campers")} moved
          </h3>
          <p className="text-sm text-muted-foreground">
            {note.swaps.length === 0
              ? "Nobody had arrived yet, so no tags need swapping."
              : `${plural(note.swaps.length, "camper", "campers")} already ${note.swaps.length === 1 ? "has" : "have"} its tag; hand them the new one.`}
          </p>
        </div>
        {canManage && (
          <div className="flex items-center gap-1">
            <LoadingButton type="button" variant="outline" pending={undoing.pending} loadingLabel="Undoing..." onClick={undo}>
              Undo
            </LoadingButton>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Dismiss the note about ${note.removed}. It can't be undone after this.`}
              disabled={undoing.pending || dismissing.pending}
              onClick={dismiss}
            >
              <IconX />
            </Button>
          </div>
        )}
      </div>
      {note.swaps.length > 0 && (
        <ul className="flex flex-col gap-2 text-sm" aria-label="Tags to swap">
          {note.swaps.map((swap) => (
            <li key={swap.camper} className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
              <span className="font-medium sm:min-w-40">{swap.camper}</span>
              <span className="flex items-center gap-3">
                <TribeLabel name={note.removed} colour={note.removedColour} className="text-muted-foreground" />
                <span aria-hidden="true">→</span>
                <TribeLabel name={swap.toTribe} colour={swap.toColour} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
