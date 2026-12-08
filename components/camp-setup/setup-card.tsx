"use client"

import * as React from "react"
import Link from "next/link"
import { format } from "date-fns"
import { AlertCircle, X } from "lucide-react"
import { IconCalendar, IconClock, IconInfoCircle } from "@tabler/icons-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { formatClosingTime } from "@/lib/closing-time"
import { formatDateTime, formatNumber } from "@/lib/format"
import { LoadingButton } from "@/components/common/loading-button"
import { useAction } from "@/lib/use-action"
import { Button } from "@/ui/button"
import { Calendar } from "@/ui/calendar"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { Input } from "@/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover"

// Until Users and roles exists, the signed-in user's name is hardcoded like the sidebar's.

export type FieldSpec<T> = { key: keyof T; label: string; format: (value: never) => string }

export const formatDate = (value: Date | null) => (value ? format(value, "dd/MM/yyyy") : "Not set")

export const formatMoney = (value: number) => `KES ${formatNumber(value)}`

function parseNumber(value: string) {
  return Number(value.replace(/\D/g, "").slice(0, 9)) || 0
}

function sameValues<T>(fields: FieldSpec<T>[], a: T, b: T) {
  return fields.every((field) => field.format(a[field.key] as never) === field.format(b[field.key] as never))
}

export function ValueBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-(--control-h) min-w-0 items-center rounded-(--control-radius) border bg-muted/20 px-2.5 text-sm font-normal tabular-nums">
      <span className="truncate">{children}</span>
    </div>
  )
}

export function SetupField({ label, editing, children }: { label: string; editing: boolean; children: React.ReactNode }) {
  const Wrapper = editing ? "label" : "div"
  return (
    <Wrapper className="flex min-w-0 flex-col gap-2 text-sm font-medium">
      {label}
      {children}
    </Wrapper>
  )
}

export function NumberField({
  label,
  value,
  editing,
  money,
  onChange,
}: {
  label: string
  value: number
  editing: boolean
  money?: boolean
  onChange: (value: number) => void
}) {
  return (
    <SetupField label={label} editing={editing}>
      {editing ? (
        <span className="relative">
          {money && <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm font-normal text-muted-foreground">KES</span>}
          <Input
            inputMode="numeric"
            className={cn("bg-input/50 tabular-nums", money && "pl-11")}
            value={formatNumber(value)}
            onChange={(event) => onChange(parseNumber(event.target.value))}
          />
        </span>
      ) : (
        <ValueBox>{money ? formatMoney(value) : formatNumber(value)}</ValueBox>
      )}
    </SetupField>
  )
}

// A date picked from a calendar. With `time`, the same popover also holds a time of day under the calendar (Closes: the day and the time the link closes),
// so it stays open after a day is picked and closes the usual ways (a click outside, Escape). The time is "HH:MM" and the field shows it beside the date.
export function DateField({
  label,
  value,
  editing,
  onChange,
  disabled,
  time,
}: {
  label: string
  value: Date | null
  editing: boolean
  onChange: (value: Date) => void
  disabled?: React.ComponentProps<typeof Calendar>["disabled"]
  time?: { value: string; onChange: (value: string) => void }
}) {
  const [open, setOpen] = React.useState(false)
  const shown = value ? (time ? `${formatDate(value)}, ${formatClosingTime(time.value)}` : formatDate(value)) : "dd/mm/yyyy"
  return (
    <SetupField label={label} editing={editing}>
      {editing ? (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" className="w-full min-w-0 justify-between bg-input/50 px-2.5 font-normal tabular-nums">
              <span className={cn("min-w-0 truncate", !value && "text-muted-foreground")}>{shown}</span>
              <IconCalendar className="text-muted-foreground" />
            </Button>
          </PopoverTrigger>
          <PopoverContent aria-label={`Choose ${label.toLowerCase()}`} className="w-auto overflow-hidden p-0" align="start">
            <Calendar
              mode="single"
              selected={value ?? undefined}
              defaultMonth={value ?? undefined}
              disabled={disabled}
              onSelect={(date) => {
                if (date) {
                  onChange(date)
                  if (!time) setOpen(false)
                }
              }}
            />
            {time && (
              <label className="flex flex-col gap-2 border-t p-3 text-sm font-medium">
                Closing time
                <span className="relative">
                  <IconClock className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="time"
                    required
                    className="appearance-none bg-input/50 pl-9 tabular-nums [&::-webkit-calendar-picker-indicator]:hidden"
                    value={time.value}
                    onChange={(event) => {
                      if (event.target.value) time.onChange(event.target.value)
                    }}
                  />
                </span>
              </label>
            )}
          </PopoverContent>
        </Popover>
      ) : (
        <ValueBox>{shown === "dd/mm/yyyy" ? formatDate(value) : shown}</ValueBox>
      )}
    </SetupField>
  )
}

// The small "i" button that explains something in a few words. A popover, so it opens on tap as well as on a mouse click.
export function InfoTip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="icon-xs" aria-label={label} className="text-muted-foreground">
          <IconInfoCircle />
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={label} className="w-64 text-sm" align="start" collisionPadding={16}>
        {children}
      </PopoverContent>
    </Popover>
  )
}

export function FieldError({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-destructive">{children}</p>
}

export type Change = { label: string; from: string; to: string }

function ReviewDialog({
  open,
  title,
  changes,
  warnings,
  pending,
  onCancel,
  onConfirm,
}: {
  open: boolean
  title: string
  changes: Change[]
  warnings: string[]
  pending: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
        <DialogHeader className="relative space-y-1 text-left">
          <DialogTitle className="text-base font-bold leading-none tracking-tight">{title}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">Check these changes before you save them.</DialogDescription>
          <Button type="button" variant="ghost" size="icon" aria-label="Close review changes" className="absolute right-0 top-0" onClick={onCancel}>
            <X className="size-4" />
          </Button>
        </DialogHeader>
        <div className="flex max-h-72 flex-col gap-2 overflow-y-auto pt-4">
          {changes.map((change) => (
            <div key={change.label} className="rounded-2xl border bg-muted/20 px-4 py-3 text-sm">
              <div className="text-muted-foreground">{change.label}</div>
              <div className="tabular-nums">
                {change.from} → <strong className="text-foreground">{change.to}</strong>
              </div>
            </div>
          ))}
        </div>
        {warnings.length > 0 && (
          <div className="flex flex-col gap-2 pt-4">
            {warnings.map((warning) => (
              <p key={warning} className="flex gap-2 text-sm text-muted-foreground">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                {warning}
              </p>
            ))}
          </div>
        )}
        <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
          <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>
            Cancel
          </Button>
          <LoadingButton type="button" pending={pending} loadingLabel="Saving..." onClick={onConfirm}>
            Save changes
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function SetupCard<T>({
  title,
  description,
  saved,
  fields,
  saveLabel,
  successMessage,
  lastSaved,
  auditHref,
  canEdit,
  onDirtyChange,
  onSave,
  validate,
  warnings,
  headerAction,
  headerExtra,
  children,
}: {
  title: string
  description: React.ReactNode
  saved: T
  fields: FieldSpec<T>[]
  saveLabel: string
  successMessage: string
  lastSaved: { by: string; at: Date }
  auditHref: string
  canEdit: boolean
  onDirtyChange: (dirty: boolean) => void
  onSave: (value: T) => void | Promise<void>
  validate: (value: T) => boolean
  warnings: (draft: T, saved: T) => string[]
  headerAction?: (value: T) => React.ReactNode // beside Edit, e.g. a Preview button
  headerExtra?: React.ReactNode // a line under the description, e.g. a share link
  children: (value: T, editing: boolean, update: (patch: Partial<T>) => void) => React.ReactNode
}) {
  // A card whose saved values aren't valid yet (a new edition's empty dates) opens straight in edit mode and can't be cancelled.
  const mustComplete = canEdit && !validate(saved)
  const [draft, setDraft] = React.useState<T | null>(mustComplete ? saved : null)
  const [reviewing, setReviewing] = React.useState(false)
  const editing = draft !== null
  const value = draft ?? saved
  const dirty = editing && !sameValues(fields, draft, saved)
  const changes = draft
    ? fields
        .filter((field) => field.format(saved[field.key] as never) !== field.format(draft[field.key] as never))
        .map((field) => ({ label: field.label, from: field.format(saved[field.key] as never), to: field.format(draft[field.key] as never) }))
    : []

  React.useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])

  const { pending, run } = useAction()
  const confirmSave = async () => {
    if (!draft) return
    if (!(await run(() => onSave(draft), "save the changes"))) return
    setReviewing(false)
    setDraft(null)
    toast.success(successMessage)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        {headerExtra}
        {(headerAction || (canEdit && !editing)) && (
          <CardAction>
            <div className="flex gap-3">
              {headerAction?.(value)}
              {canEdit && !editing && (
                <Button type="button" variant="outline" onClick={() => setDraft(saved)}>
                  Edit
                </Button>
              )}
            </div>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {children(value, editing, (patch) => setDraft((current) => ({ ...(current ?? saved), ...patch })))}
      </CardContent>
      <CardFooter className="flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        {lastSaved.at.getTime() > 0 ? (
          <Link href={auditHref} className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Last saved by {lastSaved.by}, <span className="tabular-nums">{formatDateTime(lastSaved.at)}</span>
          </Link>
        ) : (
          <span className="text-xs text-muted-foreground">Not saved yet</span>
        )}
        {editing && (
          <div className="flex justify-end gap-3">
            {!mustComplete && (
              <Button type="button" variant="outline" onClick={() => setDraft(null)}>
                Cancel
              </Button>
            )}
            <Button type="button" disabled={!dirty || !validate(value)} onClick={() => setReviewing(true)}>
              {saveLabel}
            </Button>
          </div>
        )}
      </CardFooter>
      <ReviewDialog
        open={reviewing}
        title={`Review ${title} changes`}
        changes={changes}
        warnings={draft ? warnings(draft, saved) : []}
        pending={pending}
        onCancel={() => setReviewing(false)}
        onConfirm={confirmSave}
      />
    </Card>
  )
}
