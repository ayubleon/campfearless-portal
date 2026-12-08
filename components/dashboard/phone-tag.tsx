"use client"

import * as React from "react"
import { Pencil, Smartphone } from "lucide-react"
import { Badge } from "@/ui/badge"
import { Button } from "@/ui/button"
import { LoadingButton } from "@/components/common/loading-button"
import { RowPopover } from "@/components/common/row-popover"
import { PhoneItemsField } from "@/components/dashboard/phone-items-field"
import { phoneItemLines, phoneItemsProblem } from "@/lib/phone-items"

// The roster's "Phone" tag beside a camper who handed a phone in. Like the Payments "Check code" badge it opens a popover, not a tooltip, so
// it works on a tap: it lists what came with the phone, and "Edit list" changes it in place. It only shows what it is given; saving is onSave,
// from use-roster-actions.ts, which says whether it worked so the list only closes when it did.
export function PhoneTag({
  id,
  name,
  items,
  canEdit,
  pending,
  onSave,
}: {
  id: string
  name: string
  items: string
  canEdit: boolean
  pending: boolean
  onSave: (items: string) => Promise<boolean>
}) {
  const [open, setOpen] = React.useState(false)
  const [draft, setDraft] = React.useState<string | null>(null)
  const lines = phoneItemLines(items)
  const close = (next: boolean) => {
    setOpen(next)
    if (!next) setDraft(null)
  }
  const save = async () => {
    if (draft !== null && (await onSave(draft))) setDraft(null)
  }
  return (
    <RowPopover
      open={open}
      onOpenChange={close}
      label={`What ${name} handed in`}
      trigger={
        <button type="button" aria-label={`What ${name} handed in`} className="rounded-4xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <Badge variant="outline" className="cursor-pointer border-transparent bg-status-paused text-status-paused-foreground">
            <Smartphone className="size-3" />
            Phone
          </Badge>
        </button>
      }
    >
      {draft === null ? (
        <div className="flex flex-col gap-2">
          {/* The pencil sits in the corner, level with the title, so the list itself stays the focus. */}
          <div className="flex items-center justify-between gap-2">
            <strong>Handed in</strong>
            {canEdit && (
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Edit list" className="-my-1 -mr-1" onClick={() => setDraft(items)}>
                <Pencil />
              </Button>
            )}
          </div>
          {lines.length > 0 ? (
            <ul className="flex list-disc flex-col gap-1 pl-4 text-muted-foreground">
              {lines.map((line, index) => (
                <li key={`${index}-${line}`}>{line}</li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">No items listed.</p>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <strong>Handed in</strong>
          <PhoneItemsField id={`phone-items-${id}`} value={draft} onChange={setDraft} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <LoadingButton
              type="button"
              size="sm"
              pending={pending}
              loadingLabel="Saving..."
              disabled={pending || phoneItemsProblem(draft) !== null}
              onClick={() => void save()}
            >
              Save
            </LoadingButton>
          </div>
        </div>
      )}
    </RowPopover>
  )
}
