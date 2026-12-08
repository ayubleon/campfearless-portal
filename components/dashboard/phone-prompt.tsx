"use client"

import * as React from "react"
import { X } from "lucide-react"
import { Button } from "@/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { PhoneItemsField } from "@/components/dashboard/phone-items-field"
import { phoneItemsProblem } from "@/lib/phone-items"

type PersonAsked = { id: string; name: string }

// Asked when MYF campers are checked in: did they hand a phone in? One camper answers with a single tap (Yes or No checks them in); several
// campers checked in together answer one by one, then check in. It only shows what it is given; the check-in is onAnswer, from use-roster-actions.ts.
// Yes and No look alike on purpose, so neither reads as the expected answer. A single question is closed with the X, like the portal's other dialogs. The parent gives it a new `key` for each question, so the answers always start empty.
// For one camper, Yes turns the same popup into a list of what they handed in (optional), with Back and Check in. Several campers checked in
// together skip the list; it can be added afterwards from the roster's Phone tag.
export function PhonePrompt({
  campers,
  pending,
  onAnswer,
  onCancel,
}: {
  campers: PersonAsked[]
  pending: boolean
  onAnswer: (handedInIds: string[], items?: Record<string, string>) => void
  onCancel: () => void
}) {
  const [answers, setAnswers] = React.useState<Record<string, boolean>>({})
  const handedIn = (ids: string[]) => ids.filter((id) => answers[id])
  const everyoneAnswered = campers.every(({ id }) => id in answers)
  const askedOne = campers.length === 1
  const [listing, setListing] = React.useState(false)
  const [items, setItems] = React.useState("")
  if (askedOne && listing) {
    const camper = campers[0]
    return (
      <Dialog open onOpenChange={(open) => !open && onCancel()}>
        <DialogContent showCloseButton={false} className="gap-0 p-4 sm:max-w-sm">
          <DialogHeader className="relative space-y-1 text-left">
            <DialogDescription className="text-sm text-muted-foreground">{camper.name}</DialogDescription>
            <DialogTitle className="text-base font-bold leading-none tracking-tight">What did they hand in?</DialogTitle>
            <Button type="button" variant="ghost" size="icon" aria-label="Close phone question" className="absolute right-0 top-0" onClick={onCancel}>
              <X className="size-4" />
            </Button>
          </DialogHeader>
          <div className="pt-4">
            <PhoneItemsField id="phone-items-check-in" value={items} onChange={setItems} />
          </div>
          <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:justify-stretch">
            <Button type="button" variant="outline" disabled={pending} onClick={() => setListing(false)}>
              Back
            </Button>
            <Button type="button" disabled={pending || phoneItemsProblem(items) !== null} onClick={() => onAnswer([camper.id], { [camper.id]: items })}>
              Check in
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent showCloseButton={false} className="gap-0 p-4 sm:max-w-sm">
        <DialogHeader className="relative space-y-1 text-left">
          {askedOne && <DialogDescription className="text-sm text-muted-foreground">{campers[0].name}</DialogDescription>}
          <DialogTitle className="text-base font-bold leading-none tracking-tight">Does the camper have a phone?</DialogTitle>
          {askedOne && (
            <Button type="button" variant="ghost" size="icon" aria-label="Close phone question" className="absolute right-0 top-0" onClick={onCancel}>
              <X className="size-4" />
            </Button>
          )}
        </DialogHeader>
        {askedOne ? (
          <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:justify-stretch">
            <Button type="button" variant="outline" disabled={pending} onClick={() => setListing(true)}>
              Yes
            </Button>
            <Button type="button" variant="outline" disabled={pending} onClick={() => onAnswer([])}>
              No
            </Button>
          </DialogFooter>
        ) : (
          <div className="space-y-2 pt-4">
            {campers.map(({ id, name }) => (
              <div key={id} className="flex items-center justify-between gap-3 rounded-2xl border bg-muted/20 px-3 py-2">
                <span className="min-w-0 truncate text-sm font-medium">{name}</span>
                <div className="flex shrink-0 gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={answers[id] === true ? "default" : "outline"}
                    aria-pressed={answers[id] === true}
                    onClick={() => setAnswers({ ...answers, [id]: true })}
                  >
                    Yes
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={answers[id] === false ? "default" : "outline"}
                    aria-pressed={answers[id] === false}
                    onClick={() => setAnswers({ ...answers, [id]: false })}
                  >
                    No
                  </Button>
                </div>
              </div>
            ))}
            <DialogFooter className="mt-4 flex-row justify-end gap-3">
              <Button type="button" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
              <Button type="button" disabled={pending || !everyoneAnswered} onClick={() => onAnswer(handedIn(campers.map(({ id }) => id)))}>
                Check in
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
