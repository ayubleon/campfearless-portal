"use client"

import { AlertCircle, X } from "lucide-react"
import { IconCopy } from "@tabler/icons-react"
import { toast } from "sonner"
import { Button } from "@/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/tooltip"
import { LoadingButton } from "@/components/common/loading-button"
import type { RosterCamper } from "@/lib/roster-camper"

// The dashboard roster's four confirmation dialogs. They only show what they are given; what confirming does (the database call and the
// roster changes) stays in dashboard-overview.tsx, which passes it in as onConfirm.

export type UndoRequest = { kind: "check-in" | "check-out"; camper: RosterCamper }

// The emergency contact dialog's copy button: the number goes to the clipboard so staff can paste it into a phone or a message.
async function copyContactPhone(phone: string) {
  try {
    await navigator.clipboard.writeText(phone)
    toast.success("Phone number successfully copied")
  } catch {
    toast.error("Failed to copy the phone number. Something went wrong on our end. Please try again.")
  }
}

export function ContactDialog({ camper, onClose }: { camper: RosterCamper | null; onClose: () => void }) {
  return (
    <Dialog open={camper !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="sm:max-w-lg">
        <DialogHeader className="relative space-y-1 text-left">
          <DialogTitle className="text-base font-bold leading-none tracking-tight">Emergency contact</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Who to call about <strong className="text-foreground">{camper?.name}</strong>.
          </DialogDescription>
          <Button type="button" variant="ghost" size="icon" aria-label="Close emergency contact" className="absolute right-0 top-0" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </DialogHeader>
        <div className="rounded-2xl border bg-muted/20 px-4 py-3">
          <div className="text-sm">
            <span className="font-medium">{camper?.contactName || "-"}</span>
            <span className="text-muted-foreground"> · {camper?.contactRelationship || "-"}</span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-3">
            <div className="text-base font-semibold tabular-nums">{camper?.contactPhone || "-"}</div>
            {camper?.contactPhone && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button type="button" variant="ghost" size="icon" aria-label="Copy phone number" onClick={() => copyContactPhone(camper.contactPhone)}>
                    <IconCopy />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Copy number</TooltipContent>
              </Tooltip>
            )}
          </div>
        </div>
        <DialogFooter className="mt-4 flex-row justify-end gap-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function UndoDialog({
  request,
  exitPermitTime,
  pending,
  onClose,
  onConfirm,
}: {
  request: UndoRequest | null
  exitPermitTime: string | undefined
  pending: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
        <DialogHeader className="relative space-y-1 text-left">
          <DialogTitle className="flex items-center gap-2 pr-10 text-base font-bold leading-none tracking-tight">
            <AlertCircle className="text-destructive" />
            {request?.kind === "check-out" ? "Undo check out?" : "Undo check in?"}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {request?.kind === "check-out" ? (
              <>
                <strong className="text-foreground">{request.camper.name}</strong> was checked out{exitPermitTime ? ` at ${exitPermitTime}` : ""}. Undoing it
                marks them as on site again.
              </>
            ) : (
              <>
                <strong className="text-foreground">{request?.camper.name}</strong> goes back to Registered and no longer counts as present.
              </>
            )}
          </DialogDescription>
          <Button type="button" variant="ghost" size="icon" aria-label="Close undo confirmation" className="absolute right-0 top-0" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </DialogHeader>
        <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
          <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton type="button" pending={pending} loadingLabel="Undoing..." onClick={onConfirm}>
            {request?.kind === "check-out" ? "Undo check out" : "Undo check in"}
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function CancelRegistrationDialog({
  camper,
  pending,
  onClose,
  onConfirm,
}: {
  camper: RosterCamper | null
  pending: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  return (
    <Dialog open={camper !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
        <DialogHeader className="relative space-y-1 text-left">
          <DialogTitle className="flex items-center gap-2 pr-10 text-base font-bold leading-none tracking-tight">
            <AlertCircle className="text-destructive" />
            Cancel registration?
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            <strong className="text-foreground">{camper?.name}</strong> is removed from the roster and their spot is freed. Their payment stays on record for
            follow-up.
          </DialogDescription>
          <Button type="button" variant="ghost" size="icon" aria-label="Close cancel registration" className="absolute right-0 top-0" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </DialogHeader>
        <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
          <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
            Keep registration
          </Button>
          <LoadingButton type="button" pending={pending} loadingLabel="Cancelling..." onClick={onConfirm}>
            Cancel registration
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ExitPermitDialog({
  camperName,
  pending,
  onClose,
  onConfirm,
}: {
  camperName: string | null
  pending: boolean
  onClose: () => void
  onConfirm: () => void
}) {
  return (
    <Dialog open={Boolean(camperName)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
        <DialogHeader className="gap-3 text-left">
          <DialogTitle className="flex items-center gap-2 text-base font-bold">
            <AlertCircle className="text-destructive" data-icon="inline-start" />
            Check out?
          </DialogTitle>
          <DialogDescription>
            <strong className="text-foreground">{camperName}</strong> will be marked as <strong className="text-foreground">Checked out</strong> and no longer
            counts as on site.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton
            type="button"
            pending={pending}
            loadingLabel="Checking out..."
            className="bg-primary text-primary-foreground hover:bg-primary/90"
            onClick={onConfirm}
          >
            Check out
          </LoadingButton>
        </DialogFooter>
        <Button type="button" variant="ghost" size="icon" className="absolute right-3 top-3" onClick={onClose} aria-label="Close">
          <X />
        </Button>
      </DialogContent>
    </Dialog>
  )
}
