"use client"

import * as React from "react"
import { toast } from "sonner"

import { LoadingButton } from "@/components/common/loading-button"
import { TribeLabel } from "@/components/tribes/tribe-label"
import { ApiError } from "@/lib/api"
import { planTribes } from "@/lib/tribes-data"
import type { CampTribes, TribePlan } from "@/lib/tribes"
import { useAction } from "@/lib/use-action"
import { Button } from "@/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table"

const peopleNoun = (count: number) => (count === 1 ? "camper" : "campers")

// What planning would do, worked out by the database and not kept (a preview), for the admin to look over before pressing Apply.
function PlanPreview({ camp, onApplied, onClose }: { camp: CampTribes; onApplied: () => Promise<void>; onClose: () => void }) {
  const [preview, setPreview] = React.useState<TribePlan | null>(null)
  const [problem, setProblem] = React.useState("")
  const { pending, run } = useAction()

  React.useEffect(() => {
    let current = true
    planTribes(camp.camp, false)
      .then((plan) => {
        if (current) setPreview(plan)
      })
      .catch((error) => {
        if (current) setProblem(error instanceof ApiError ? error.message : "Couldn't work out the new arrangement. Please try again.")
      })
    return () => {
      current = false
    }
  }, [camp.camp])

  const apply = async () => {
    const applied = await run(async () => {
      await planTribes(camp.camp, true)
      await onApplied()
    }, "rebalance the tribes")
    if (!applied) return
    toast.success("Tribes rebalanced")
    onClose()
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Rebalance the tribes of {camp.camp}</DialogTitle>
        <DialogDescription>Nothing changes until you press Apply. Campers who have arrived, or that you moved by hand, stay where they are.</DialogDescription>
      </DialogHeader>
      <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto">
        {problem !== "" && (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        )}
        {preview === null && problem === "" && <p className="text-sm text-muted-foreground">Working out the new arrangement...</p>}
        {preview && (
          <>
            <p className="text-sm">
              {preview.moved === 0 ? (
                "Everyone is already in the right place."
              ) : (
                <>
                  <strong className="tabular-nums">{preview.moved}</strong> {peopleNoun(preview.moved)} will be placed or moved. This is how the tribes will
                  look:
                </>
              )}
            </p>
            <div className="overflow-x-auto rounded-(--card-radius) border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tribe</TableHead>
                    <TableHead className="text-right">Female</TableHead>
                    <TableHead className="text-right">Male</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.tribes.map((tribe) => (
                    <TableRow key={tribe.id}>
                      <TableCell>
                        <TribeLabel name={tribe.name} colour={tribe.colour} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{tribe.girls}</TableCell>
                      <TableCell className="text-right tabular-nums">{tribe.boys}</TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{tribe.girls + tribe.boys}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <LoadingButton type="button" pending={pending} loadingLabel="Applying..." disabled={preview === null || preview.moved === 0} onClick={apply}>
          Apply
        </LoadingButton>
      </DialogFooter>
    </>
  )
}

export function TribePlanDialog({
  camp,
  open,
  onOpenChange,
  onApplied,
}: {
  camp: CampTribes
  open: boolean
  onOpenChange: (open: boolean) => void
  onApplied: () => Promise<void>
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {/* Mounted only while open, so every opening asks the database afresh. */}
        {open && <PlanPreview camp={camp} onApplied={onApplied} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}
