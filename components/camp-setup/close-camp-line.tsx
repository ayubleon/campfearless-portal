"use client"

import * as React from "react"
import { AlertCircle, X } from "lucide-react"
import { useSession } from "@/components/session/session-provider"
import { Button } from "@/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { LoadingButton } from "@/components/common/loading-button"
import type { CampRecord } from "@/lib/camp-data"
import { leavingWhenClosed, statsForEdition } from "@/lib/dashboard-stats"
import { canCloseCamp } from "@/lib/camp-closing"
import { formatNumber } from "@/lib/format"
import { InfoTip } from "@/components/camp-setup/setup-card"

// The divider runs from one edge of the card to the other, so the row cancels the card content's side padding and puts it back inside.
const edgeToEdgeRow = "-mx-(--card-spacing) flex justify-end border-t px-(--card-spacing) pt-4"

const countOf = (count: number, word: string) => `${formatNumber(count)} ${word}${count === 1 ? "" : "s"}`

// "Close camp" ends a camp's attendance once its days are over: everyone still checked in is checked out in one step. Only a Super admin sees it.
// Closing is undone with "Reopen camp", which does not check anyone back in (a Super admin undoes the check-outs they need on the roster).
export function CloseCampLine({
  camp,
  other,
  onClose,
  onReopen,
}: {
  camp: CampRecord
  other: CampRecord
  onClose: () => Promise<boolean>
  onReopen: () => Promise<boolean>
}) {
  const { isSuperAdmin } = useSession()
  const [confirming, setConfirming] = React.useState(false)
  const [pending, setPending] = React.useState(false)
  if (!isSuperAdmin || !camp.runs) return null

  const finish = async (action: () => Promise<boolean>) => {
    setPending(true)
    const done = await action()
    setPending(false)
    if (done) setConfirming(false)
  }

  if (camp.campClosed) {
    return (
      <div className={edgeToEdgeRow + " flex-wrap items-center gap-x-3 gap-y-1"}>
        <span className="text-sm text-muted-foreground">Closed. Only a Super admin can change attendance now.</span>
        <Button type="button" variant="outline" disabled={pending} onClick={() => finish(onReopen)}>
          Reopen {camp.id}
        </Button>
      </div>
    )
  }

  // Facilitators serving both camps leave only with the last camp that is still open.
  const lastToClose = !other.runs || other.campClosed
  const leaving = leavingWhenClosed(camp.id, statsForEdition(camp.editionId), lastToClose)
  const available = canCloseCamp(camp.details.campEnd)
  return (
    <div className={edgeToEdgeRow + " items-center gap-1"}>
      {!available && <InfoTip label={`When ${camp.id} can be closed`}>It can be closed from the last day of camp only.</InfoTip>}
      <Button
        type="button"
        variant="outline"
        disabled={!available}
        className="border-destructive/50 bg-destructive/10 text-destructive hover:bg-destructive/20 hover:text-destructive"
        onClick={() => setConfirming(true)}
      >
        Close {camp.id}
      </Button>
      <Dialog open={confirming} onOpenChange={(open) => !open && !pending && setConfirming(false)}>
        <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
          <DialogHeader className="relative space-y-1 text-left">
            <DialogTitle className="flex items-center gap-2 pr-10 text-base font-bold leading-none tracking-tight">
              <AlertCircle className="text-destructive" />
              Close {camp.id}?
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              <strong className="text-foreground">{countOf(leaving.campers, "camper")}</strong> and{" "}
              <strong className="text-foreground">{countOf(leaving.facilitators, "facilitator")}</strong> who are still checked in will be checked out. Campers
              who never checked in will show as No-show. After this only a Super admin can change attendance at {camp.id}, and you can reopen it.
            </DialogDescription>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Close ${camp.id} confirmation`}
              className="absolute right-0 top-0"
              disabled={pending}
              onClick={() => setConfirming(false)}
            >
              <X className="size-4" />
            </Button>
          </DialogHeader>
          <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
            <Button type="button" variant="outline" disabled={pending} onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <LoadingButton type="button" pending={pending} loadingLabel="Closing..." onClick={() => finish(onClose)}>
              Close {camp.id}
            </LoadingButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
