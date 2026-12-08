"use client"

import * as React from "react"
import { toast } from "sonner"

import { LoadingButton } from "@/components/common/loading-button"
import { TribeDot } from "@/components/tribes/tribe-label"
import { moveCamperToTribe } from "@/lib/tribes-data"
import type { TribeStanding } from "@/lib/tribes"
import { useAction } from "@/lib/use-action"
import { Button } from "@/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select"

export type MovingCamper = { id: string; name: string; tribeId: string | null }

// Moves one camper to another tribe by hand (Super admin and Lead registrar). The server keeps them there whenever the tribes re-spread.
export function TribeMoveDialog({
  camper,
  tribes,
  onOpenChange,
  onMoved,
}: {
  camper: MovingCamper | null
  tribes: TribeStanding[]
  onOpenChange: (open: boolean) => void
  onMoved: () => Promise<void>
}) {
  const [chosen, setChosen] = React.useState("")
  const { pending, run } = useAction()
  const options = tribes.filter((tribe) => tribe.id !== camper?.tribeId)

  const move = async () => {
    if (!camper || chosen === "") return
    const moved = await run(async () => {
      await moveCamperToTribe(camper.id, chosen)
      await onMoved()
    }, "move the camper")
    if (!moved) return
    toast.success(`${camper.name} moved to ${tribes.find((tribe) => tribe.id === chosen)?.name ?? "the new tribe"}`)
    onOpenChange(false)
  }

  return (
    <Dialog
      open={camper !== null}
      onOpenChange={(open) => {
        if (!open) setChosen("")
        onOpenChange(open)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Move {camper?.name}</DialogTitle>
          <DialogDescription>They stay in the new tribe, even when the tribes are rebalanced. Their tag will need to be changed.</DialogDescription>
        </DialogHeader>
        <Select value={chosen} onValueChange={setChosen}>
          <SelectTrigger aria-label="New tribe">
            <SelectValue placeholder="Choose a tribe" />
          </SelectTrigger>
          <SelectContent>
            {options.map((tribe) => (
              <SelectItem key={tribe.id} value={tribe.id}>
                <span className="flex items-center gap-2">
                  <TribeDot colour={tribe.colour} />
                  {tribe.name}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <LoadingButton type="button" pending={pending} loadingLabel="Moving..." disabled={chosen === ""} onClick={move}>
            Move camper
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
