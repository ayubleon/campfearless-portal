"use client"

import { IconSearch } from "@tabler/icons-react"
import { X } from "lucide-react"
import { Badge } from "@/ui/badge"
import { Button } from "@/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog"
import { Input } from "@/ui/input"
import { cn } from "@/lib/utils"
import { statusClass } from "@/lib/status"
import { LoadingButton } from "@/components/common/loading-button"
import { CampLabel } from "@/components/common/camp-label"
import { useSession } from "@/components/session/session-provider"
import { attendanceLocked, shownStatus } from "@/lib/camp-closing"
import type { RosterCamper } from "@/lib/roster-camper"

type CheckInMatch = { camper: RosterCamper; id: string }

// The popup behind the dashboard's "Check-in/out camper" card: a search, then each match with its own Check in or Check out button, the same
// buttons and rules as the roster. It only shows what it is given; the check-in and the exit permit are run by dashboard-overview.tsx.
export function CheckInDialog({
  open,
  search,
  onSearch,
  matches,
  total,
  close,
  statusOf,
  exitPermitTimes,
  pending,
  activeId,
  onCheckIn,
  onCheckOut,
  onClose,
}: {
  open: boolean
  search: string
  onSearch: (text: string) => void
  matches: CheckInMatch[]
  total: number // every match, though at most the first ones are in `matches`
  close: boolean // nobody matched exactly, so `matches` are the closest names to what was typed
  statusOf: (id: string, camper: RosterCamper) => string
  exitPermitTimes: Record<string, string>
  pending: boolean
  activeId: string | null
  onCheckIn: (id: string) => void
  onCheckOut: (id: string) => void
  onClose: () => void
}) {
  const { can, isSuperAdmin } = useSession()
  const searching = search.trim() !== ""
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      {/* Pinned near the top, not centred: a centred popup moves up and down on every key as the list changes length. */}
      <DialogContent showCloseButton={false} className="top-[10dvh] translate-y-0 gap-0 p-4 sm:top-[15dvh] sm:max-w-xl">
        <DialogHeader className="relative space-y-1 text-left">
          <DialogTitle className="text-base font-bold leading-none tracking-tight">Check-in/out camper</DialogTitle>
          <DialogDescription className="pr-10 text-sm text-muted-foreground">Search by name, phone or M-Pesa code.</DialogDescription>
          <Button type="button" variant="ghost" size="icon" aria-label="Close check-in/out" className="absolute right-0 top-0" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </DialogHeader>
        <div className="space-y-3 pt-3">
          <div className="relative">
            <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              value={search}
              onChange={(event) => onSearch(event.target.value)}
              className="border bg-input/50 pl-8"
              aria-label="Find someone by name, phone or M-Pesa code"
              placeholder="Search"
            />
          </div>
          {/* Read out as it changes, so someone using a screen reader hears how many were found, or that these are close matches. */}
          {searching && (
            <div className="text-sm" role="status" aria-live="polite">
              {total === 0
                ? "No one matches this search."
                : close
                  ? `No exact match. ${total === 1 ? "1 close match" : `${total} close matches`}, closest first.`
                  : `${total} ${total === 1 ? "registration" : "registrations"} found.`}
              {total > matches.length && (
                <span className="text-muted-foreground"> Showing the first {matches.length}. Type more of the name to narrow it down.</span>
              )}
            </div>
          )}
          {/* Scrolls once a common name finds many people, so the search stays in view. Like the Quick summary, the list reaches into the
              popup's side padding (-mr-2 pr-3), so the scrollbar sits in that gutter instead of on top of the results. */}
          <div className="-ml-1 -mr-2 max-h-80 space-y-2 overflow-y-auto pl-1 pr-3">
            {matches.map(({ camper, id }) => {
              const status = statusOf(id, camper)
              const locked = attendanceLocked(camper.camp, isSuperAdmin)
              return (
                // The name runs the full width of the row; the button sits on the line below it, beside the age and status.
                <div
                  key={id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 rounded-2xl border bg-muted/20 px-3 py-2 duration-200 animate-in fade-in-0 motion-reduce:animate-none"
                >
                  {/* The camp tells apart people who share a name. The full name always shows (wrapping if it must), never cut short: it is how
                      staff pick the right person. */}
                  <div className="col-span-2 flex items-start gap-2 text-sm font-medium">
                    <CampLabel camp={camper.camp} className="shrink-0" />
                    <span className="min-w-0 break-words">{camper.name}</span>
                  </div>
                  {/* On a phone the status badge sits under the age; from tablet width up, beside it. */}
                  <div className="flex flex-col items-start gap-1 pt-1 text-sm text-muted-foreground sm:flex-row sm:items-center sm:gap-2">
                    {camper.ageLine}
                    <Badge variant="outline" className={cn("whitespace-nowrap", statusClass(shownStatus(status, camper.camp)))}>
                      {shownStatus(status, camper.camp)}
                    </Badge>
                  </div>
                  {/* The same rules as the roster: nobody at a closed camp (a Super admin can), and each action needs its own permission. */}
                  {status === "Registered" && can("check-in") && !locked ? (
                    <LoadingButton
                      type="button"
                      className="shrink-0"
                      pending={pending && activeId === id}
                      loadingLabel="Checking in..."
                      disabled={pending}
                      onClick={() => onCheckIn(id)}
                    >
                      Check in
                    </LoadingButton>
                  ) : status === "Checked in" && can("check-out") && !locked ? (
                    <Button type="button" variant="outline" className="shrink-0" disabled={pending} onClick={() => onCheckOut(id)}>
                      Check out
                    </Button>
                  ) : (
                    exitPermitTimes[id] && <span className="shrink-0 text-sm text-muted-foreground">{exitPermitTimes[id]}</span>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
