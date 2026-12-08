"use client"

import * as React from "react"
import { differenceInCalendarDays, format } from "date-fns"
import { AlertCircle, X } from "lucide-react"
import { toast } from "sonner"
import { atClosingTime, closingMoment, formatClosingTime, hasClosed, kenyaNow } from "@/lib/closing-time"
import { campDatesSet, campOverlap, facilitatorAddress, canSwitchOffCamp, type CampDetails, type CampRecord } from "@/lib/camp-data"
import { cn } from "@/lib/utils"
import { formatNumber } from "@/lib/format"
import { statusClass } from "@/lib/status"
import { Badge } from "@/ui/badge"
import { UndoOverlay } from "@/components/camp-setup/undo-overlay"
import { Button } from "@/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { Progress } from "@/ui/progress"
import { Switch } from "@/ui/switch"
import { CloseCampLine } from "@/components/camp-setup/close-camp-line"

// Until Users and roles exists, the signed-in user's name is hardcoded like the sidebar's.
import {
  FieldSpec,
  formatDate,
  formatMoney,
  ValueBox,
  SetupField,
  NumberField,
  DateField,
  InfoTip,
  FieldError,
  SetupCard,
} from "@/components/camp-setup/setup-card"

export type Camp = CampRecord

const campFields: FieldSpec<CampDetails>[] = [
  { key: "campStart", label: "Camp start", format: formatDate },
  { key: "campEnd", label: "Camp end", format: formatDate },
  { key: "camperLimit", label: "Camper limit", format: formatNumber },
  { key: "onlineFee", label: "Online registration", format: formatMoney },
  { key: "walkInFee", label: "Walk-in (desk) registration", format: formatMoney },
  { key: "opens", label: "Registration opens", format: formatDate },
  { key: "closes", label: "Registration closes", format: formatDate },
  { key: "closesTime", label: "Registration closing time", format: formatClosingTime },
]

export function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}

function linkStatus(camp: Camp, closed = false) {
  if (closed) return "Closed"
  const today = new Date()
  const { opens, closes, closesTime } = camp.details
  if (!opens || !closes) return "Dates needed"
  if (hasClosed(format(closes, "yyyy-MM-dd"), closesTime, kenyaNow())) return "Inactive"
  if (camp.paused) return "Paused"
  return opens > today ? "Scheduled" : "Active link"
}

function linkHint(camp: Camp, status: string) {
  if (status === "Closed") return "This edition is closed. Campers can't sign up."
  const today = new Date()
  const { opens, closes } = camp.details
  if (!opens || !closes) return "Set the camp dates and the registration window to open registration."
  if (status === "Inactive") return `Closed on ${formatDate(closes)} at ${formatClosingTime(camp.details.closesTime)}.`
  if (status === "Paused") return "Campers can't sign up until you resume the link."
  if (status === "Scheduled") {
    const days = differenceInCalendarDays(opens, today)
    return days === 1 ? "Opens tomorrow." : `Opens in ${plural(days, "day")}.`
  }
  const days = differenceInCalendarDays(closes, today)
  return days === 0 ? `Closes today${atClosingTime(camp.details.closesTime)}.` : `Closes in ${plural(days, "day")}.`
}

function SpotsInfo() {
  return <InfoTip label="How camper spots are counted">Facilitators and discounted campers are counted. Cancelled registrations free up a spot.</InfoTip>
}

export function CampCard({
  camp,
  other,
  canEdit,
  closed,
  onDirtyChange,
  onSave,
  onTogglePause,
  onRuns,
  onCloseCamp,
  onReopenCamp,
  onCountdown,
}: {
  camp: Camp
  other: Camp
  canEdit: boolean
  closed: boolean
  onDirtyChange: (dirty: boolean) => void
  onRuns: (runs: boolean) => void
  onCloseCamp: () => Promise<boolean>
  onReopenCamp: () => Promise<boolean>
  onCountdown: (visible: boolean) => void
  onSave: (details: CampDetails) => void | Promise<void>
  onTogglePause: () => void
}) {
  const status = linkStatus(camp, closed)
  const overlapMessage = (details: CampDetails) => {
    if (!other.runs || !camp.runs) return null
    const overlap = campOverlap(details, other.details)
    return overlap ? `MYF and MYA overlap from ${formatDate(overlap.start)} to ${formatDate(overlap.end)}. Camps should not run at the same time.` : null
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`https://${camp.link}`)
      toast.success("Registration link successfully copied")
    } catch {
      toast.error("Failed to copy link. Something went wrong on our end. Please try again.")
    }
  }

  return (
    <SetupCard
      title={`${camp.id} setup`}
      description={camp.description}
      headerExtra={<CampRunsLine camp={camp} other={other} canEdit={canEdit} closed={closed} onChange={onRuns} />}
      saved={camp.details}
      fields={campFields}
      saveLabel={`Save ${camp.id} setup`}
      successMessage={`${camp.id} setup successfully saved`}
      lastSaved={camp.lastSaved}
      auditHref={`/audit-log?camp=${camp.id}&area=camp-setup`}
      canEdit={canEdit}
      onDirtyChange={onDirtyChange}
      onSave={onSave}
      validate={(details) =>
        campDatesSet(details) &&
        details.campEnd! >= details.campStart! &&
        details.closes! >= details.opens! &&
        details.camperLimit >= camp.spotsUsed &&
        details.camperLimit > 0
      }
      warnings={(draft, saved) => [
        ...(draft.onlineFee !== saved.onlineFee || draft.walkInFee !== saved.walkInFee
          ? [`New fees apply to new registrations only. The ${formatNumber(camp.spotsUsed)} campers already registered keep what they paid.`]
          : []),
        ...(draft.closes &&
        saved.closes &&
        closingMoment(format(draft.closes, "yyyy-MM-dd"), draft.closesTime) < closingMoment(format(saved.closes, "yyyy-MM-dd"), saved.closesTime) &&
        status !== "Inactive"
          ? [`Registration will now close on ${formatDate(draft.closes)} at ${formatClosingTime(draft.closesTime)}. Campers can't sign up after that.`]
          : []),
        ...(draft.closes && draft.campStart && draft.closes > draft.campStart ? ["Registration closes after the camp starts."] : []),
        ...(overlapMessage(draft) ? [overlapMessage(draft)!] : []),
      ]}
    >
      {(details, editing, update) => {
        const spotsLeft = Math.max(details.camperLimit - camp.spotsUsed, 0)
        const usedPercent = details.camperLimit ? Math.min((camp.spotsUsed / details.camperLimit) * 100, 100) : 100
        return (
          <div className="flex flex-col gap-8">
            <div className="grid gap-x-10 gap-y-8 md:grid-cols-2 xl:grid-cols-3">
              <section className="flex min-w-0 flex-col gap-4">
                <h3 className="-mb-2 text-sm text-muted-foreground">Dates</h3>
                <div className="grid grid-cols-2 gap-4">
                  <DateField
                    label="Camp start"
                    value={details.campStart}
                    editing={editing}
                    onChange={(campStart) => update({ campStart, campEnd: details.campEnd && details.campEnd < campStart ? campStart : details.campEnd })}
                  />
                  <DateField
                    label="Camp end"
                    value={details.campEnd}
                    editing={editing}
                    disabled={details.campStart ? { before: details.campStart } : undefined}
                    onChange={(campEnd) => update({ campEnd })}
                  />
                </div>
                {overlapMessage(details) && <FieldError>{overlapMessage(details)}</FieldError>}
                <div className="flex flex-col gap-2">
                  <NumberField label="Camper limit" value={details.camperLimit} editing={editing} onChange={(camperLimit) => update({ camperLimit })} />
                  <Progress value={usedPercent} aria-label="Camper spots used" className="h-1.5 bg-muted [&>div]:bg-emerald-500" />
                  {editing && details.camperLimit < camp.spotsUsed && (
                    <FieldError>The limit can&apos;t be below the {formatNumber(camp.spotsUsed)} spots already used.</FieldError>
                  )}
                  <p className="flex items-center gap-1 text-sm text-muted-foreground">
                    <span>
                      <span className="tabular-nums">
                        {formatNumber(camp.spotsUsed)} of {formatNumber(details.camperLimit)}
                      </span>{" "}
                      camper spots used. <span className="tabular-nums">{formatNumber(spotsLeft)}</span> left.
                    </span>
                    <SpotsInfo />
                  </p>
                </div>
              </section>
              <section className="flex min-w-0 flex-col gap-4">
                <h3 className="-mb-2 text-sm text-muted-foreground">Fees, full payment only</h3>
                <NumberField label="Online registration" money value={details.onlineFee} editing={editing} onChange={(onlineFee) => update({ onlineFee })} />
                <NumberField
                  label="Walk-in (desk) registration"
                  money
                  value={details.walkInFee}
                  editing={editing}
                  onChange={(walkInFee) => update({ walkInFee })}
                />
              </section>
              <section className="flex min-w-0 flex-col gap-4 md:col-span-2 xl:col-span-1">
                <h3 className="-mb-2 flex items-center gap-1 text-sm text-muted-foreground">
                  Registration link
                  <InfoTip label="What the registration link does">
                    Sends campers straight to {camp.id} registration. The address never changes, so a link you shared earlier keeps working in every edition.
                  </InfoTip>
                </h3>
                <SetupField label="Registration link" editing={false}>
                  <span className="flex items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <ValueBox>
                        <span className="text-muted-foreground">{camp.link}</span>
                      </ValueBox>
                    </span>
                    <Badge variant="outline" className={cn("whitespace-nowrap", statusClass(status))}>
                      {status}
                    </Badge>
                  </span>
                </SetupField>
                <div className="flex flex-col gap-2">
                  <div className="grid grid-cols-2 gap-4">
                    <DateField
                      label="Opens"
                      value={details.opens}
                      editing={editing}
                      onChange={(opens) => update({ opens, closes: details.closes && details.closes < opens ? opens : details.closes })}
                    />
                    <DateField
                      label="Closes"
                      value={details.closes}
                      editing={editing}
                      disabled={details.opens ? { before: details.opens } : undefined}
                      onChange={(closes) => update({ closes })}
                      time={{ value: details.closesTime, onChange: (closesTime) => update({ closesTime }) }}
                    />
                  </div>
                  {editing && details.closes && details.campStart && details.closes > details.campStart && (
                    <FieldError>Registration closes after the camp starts.</FieldError>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <Switch
                    checked={camp.showCountdown}
                    disabled={!canEdit || closed}
                    aria-label={`Show the ${camp.id} closing countdown on the welcome page`}
                    onCheckedChange={onCountdown}
                  />
                  <span className="text-sm font-medium">Show closing countdown</span>
                  <InfoTip label="What the closing countdown is">
                    A line on the welcome page card, such as &quot;Registration closes in 5 days&quot;. It appears only in the last 14 days before the link
                    closes.
                  </InfoTip>
                </div>
                <div className="flex flex-col gap-2">
                  <div className="flex justify-end gap-3">
                    <Button type="button" variant="outline" onClick={copyLink}>
                      Copy link
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={status === "Inactive" || status === "Dates needed" || status === "Closed"}
                      onClick={onTogglePause}
                    >
                      {camp.paused ? "Resume link" : "Pause link"}
                    </Button>
                  </div>
                  <p className="text-right text-sm text-muted-foreground">{linkHint(camp, status)}</p>
                </div>
              </section>
            </div>
            {!closed && <CloseCampLine camp={camp} other={other} onClose={onCloseCamp} onReopen={onReopenCamp} />}
          </div>
        )
      }}
    </SetupCard>
  )
}

// "Runs in this edition": switches a camp off for the open edition (for example when only MYA is held). Turning it back on is instant;
// turning it off asks first, and is not allowed while anyone is registered for the camp or if it is the edition's only camp.
// The facilitators' registration link, beside their fee. Always read-only (the address is permanent) and, unlike a camp's link, with no pause switch.
export function FacilitatorLinkSection() {
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`https://${facilitatorAddress}`)
      toast.success("Registration link successfully copied")
    } catch {
      toast.error("Failed to copy link. Something went wrong on our end. Please try again.")
    }
  }
  return (
    <section className="flex min-w-0 flex-col gap-4 md:col-span-2 xl:col-span-1">
      <h3 className="-mb-2 flex items-center gap-1 text-sm text-muted-foreground">
        Facilitator registration link
        <InfoTip label="What the facilitator registration link does">
          Sends facilitators straight to their registration page. The address never changes, so a link you shared earlier keeps working in every edition.
        </InfoTip>
      </h3>
      <SetupField label="Registration link" editing={false}>
        <ValueBox>
          <span className="text-muted-foreground">{facilitatorAddress}</span>
        </ValueBox>
      </SetupField>
      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={copyLink}>
          Copy link
        </Button>
      </div>
    </section>
  )
}

function CampRunsLine({
  camp,
  other,
  canEdit,
  closed,
  onChange,
}: {
  camp: Camp
  other: Camp
  canEdit: boolean
  closed: boolean
  onChange: (runs: boolean) => void
}) {
  const [dialog, setDialog] = React.useState<"off" | "blocked" | null>(null)
  const allowed = canSwitchOffCamp(camp.spotsUsed, other.runs ? 1 : 0)
  const close = () => setDialog(null)
  if (closed) return <p className="text-sm text-muted-foreground">{camp.runs ? "Ran in this edition." : "Did not run in this edition."}</p>
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <div className="flex items-center gap-3">
        <Switch
          checked={camp.runs}
          disabled={!canEdit}
          aria-label={`${camp.id} runs in this edition`}
          onCheckedChange={(next) => (next ? onChange(true) : setDialog(allowed ? "off" : "blocked"))}
        />
        <span className="text-sm font-medium">Runs in this edition</span>
      </div>
      {!camp.runs && <span className="text-sm text-muted-foreground">Hidden from the welcome page, registration and the dashboard.</span>}
      <Dialog open={dialog !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
          <DialogHeader className="relative space-y-1 text-left">
            <DialogTitle className="flex items-center gap-2 pr-10 text-base font-bold leading-none tracking-tight">
              <AlertCircle className="text-destructive" />
              {dialog === "blocked" ? `Can't switch off ${camp.id} yet` : `Switch off ${camp.id}?`}
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              {dialog === "blocked" ? (
                camp.spotsUsed > 0 ? (
                  <>
                    <strong className="text-foreground">{formatNumber(camp.spotsUsed)}</strong> {camp.spotsUsed === 1 ? "person has" : "people have"} already
                    registered for {camp.id} in this edition. A camp with registrations has to stay on.
                  </>
                ) : (
                  <>{camp.id} is the only camp in this edition. An edition needs at least one camp, so switch the other camp on first.</>
                )
              ) : (
                <>
                  <strong className="text-foreground">{camp.id}</strong> will be hidden from the welcome page, its registration link will stop taking sign-ups,
                  and it will leave the dashboard, Registration, Waivers and Payments for this edition. Its settings are kept and you can switch it on again.
                </>
              )}
            </DialogDescription>
            <Button type="button" variant="ghost" size="icon" aria-label="Close" className="absolute right-0 top-0" onClick={close}>
              <X className="size-4" />
            </Button>
          </DialogHeader>
          <DialogFooter className={cn("mt-4 gap-3 sm:mt-6", dialog === "blocked" ? "flex-row justify-end" : "grid grid-cols-2 sm:justify-stretch")}>
            {dialog === "blocked" ? (
              <Button type="button" onClick={close}>
                Got it
              </Button>
            ) : (
              <>
                <Button type="button" variant="outline" onClick={close}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    onChange(false)
                    close()
                  }}
                >
                  Switch off {camp.id}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export function PauseOverlay({ camp, onUndo, onDone }: { camp: Camp; onUndo: () => void; onDone: () => void }) {
  return (
    <UndoOverlay
      title={camp.paused ? "Registration link paused" : "Registration link resumed"}
      description={camp.paused ? `${camp.id} campers can't sign up until you resume the link.` : `${camp.id} campers can sign up again.`}
      onUndo={onUndo}
      onDone={() => {
        onDone()
        toast.success(camp.paused ? "Registration link successfully paused" : "Registration link successfully resumed")
      }}
    />
  )
}
