"use client"

import { forgetCached } from "@/lib/page-cache"
import { LoadingButton } from "@/components/common/loading-button"
import { useAction } from "@/lib/use-action"
import { ApiError, rpcOk, rpcCall } from "@/lib/api"
import { expectShape, walkInReplyShape } from "@/lib/answer-shapes"
import { liveMode } from "@/lib/supabase"
import { useSession } from "@/components/session/session-provider"
import { DuplicateDialog, type DuplicateState } from "@/components/registration/duplicate-dialog"
import { mpesaCodeUsed, registerWalkIns, type DuplicateMatch } from "@/lib/records"
import { currentUser } from "@/lib/session"
import { EditionScope } from "@/components/common/edition-scope"
import * as React from "react"
import { IconMinus, IconPlus } from "@tabler/icons-react"
import { toast } from "sonner"

import { formatNumber } from "@/lib/format"
import { maxBatch } from "@/lib/registration-rules"
import { codeCharactersOnly } from "@/lib/validation"
import { LeaveGuard } from "@/components/common/leave-guard"
import { Field } from "@/components/common/field"
import { ManualCodeNotice, usePaymentBoxNotice } from "@/components/registration/manual-code-notice" // typed M-Pesa code
import { campDayRestricted, opensIn, runningCamps } from "@/lib/camp-data"
import { Button } from "@/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card"
import { Input } from "@/ui/input"
import { Tabs, TabsList, TabsTrigger } from "@/ui/tabs"
import { paybill } from "@/lib/paybill"
import { Camp, CamperForm, ContactForm, camps, emptyCamper, emptyContact, codeValid, camperValid, batchDuplicates, contactValid } from "@/lib/registration-form"
import { FieldError, CamperCard, ContactFields } from "@/components/registration/registration-fields"

export function RegistrationScreen() {
  const { canSeeCamp, isSuperAdmin } = useSession()
  // When only one camp is running, or the signed-in person has access to only one, there is no camp to choose: it is that camp.
  const running = runningCamps().filter((camp) => canSeeCamp(camp))
  const [camp, setCamp] = React.useState<Camp>(running[0] ?? "MYF")
  const [campers, setCampers] = React.useState<CamperForm[]>([emptyCamper()])
  const [contact, setContact] = React.useState<ContactForm>(emptyContact())
  const [code, setCode] = React.useState("")
  const codeNotice = usePaymentBoxNotice(code, false) // typed M-Pesa code

  const settings = camps[camp]
  const spotsLeft = Math.max(settings.camperLimit - settings.spotsUsed, 0)
  const maxCount = Math.max(1, Math.min(maxBatch, spotsLeft))
  // A full camp takes nobody more: the registration stays blocked until a spot frees up or the limit is raised in Camp setup.
  const campFull = spotsLeft === 0
  // Walk-ins can be filled in and reviewed before camp day (so staff can familiarise themselves), but not submitted: only a Super
  // admin can register one before that camp's own camp day (migration 0054).
  const campRestricted = !isSuperAdmin && campDayRestricted(camp)
  const count = campers.length
  const total = settings.walkInFee * count
  const valid =
    !campFull &&
    !campRestricted &&
    campers.every((camper) => camperValid(camp, camper)) &&
    contactValid(contact) &&
    codeValid(code) &&
    (liveMode || !mpesaCodeUsed(code))
  const setCount = (next: number) =>
    setCampers((current) => (next > current.length ? [...current, ...Array.from({ length: next - current.length }, emptyCamper)] : current.slice(0, next)))
  // Camper 2 and onwards can be removed again; camper 1 stays, so a batch is never empty.
  const removeCamper = (index: number) => setCampers((current) => current.filter((_, i) => i !== index))
  const updateCamper = (index: number, patch: Partial<CamperForm>) =>
    setCampers((current) => current.map((camper, i) => (i === index ? { ...camper, ...patch } : camper)))
  const switchCamp = (next: string) => {
    setCamp(next as Camp)
    const nextLeft = Math.max(camps[next as Camp].camperLimit - camps[next as Camp].spotsUsed, 0)
    setCampers((current) => current.slice(0, Math.max(1, Math.min(maxBatch, nextLeft))))
    setCampers((current) => current.map((camper) => ({ ...camper, age: "" })))
    setContact((current) => ({ ...current, relationship: camps[next as Camp].relationships.includes(current.relationship) ? current.relationship : "" }))
  }
  const reset = () => {
    setCampers([emptyCamper()])
    setContact(emptyContact())
    setCode("")
  }

  const [duplicate, setDuplicate] = React.useState<DuplicateState | null>(null)
  const { refreshData } = useSession()
  // With the database connected, the server does the checks (duplicates, code, spots) and makes the records straight away; Undo cancels them.
  const submitLive = async (confirm: boolean) => {
    type Answer = { ok: boolean; reason?: string; message?: string; ids?: string[]; matches?: DuplicateMatch[] }
    const holder: { value: Answer | null } = { value: null }
    const ok = await run(async () => {
      forgetCached("screen", "payments") // a walk-in adds a payment, so the Payments list is read fresh next time
      const { data, error } = await rpcCall("submit_walk_in_registration", {
        input: {
          camp,
          code,
          confirm,
          campers: campers.map((camper) => ({
            ...camper,
            medicalDetails: camper.medical ? camper.medicalDetails : "",
          })),
          contact: { firstName: contact.firstName.trim(), lastName: contact.lastName.trim(), phone: contact.phone.trim(), relationship: contact.relationship },
        },
      })
      if (error) throw new Error(error.message)
      holder.value = expectShape<Answer>("The registration answer", walkInReplyShape, data)
      const reply = holder.value
      if (!reply?.ok && reply?.reason !== "duplicate" && reply?.reason !== "warning")
        throw new ApiError(reply?.message ?? "The server refused this registration.")
    }, "register the campers")
    if (!ok || !holder.value) return
    const result = holder.value
    if (result.ok) {
      // Registering happens all day, so it confirms with a toast, like check-in: it has already taken effect, and Undo (5 seconds) cancels it.
      const ids = result.ids ?? []
      toast.success(count === 1 ? "Camper successfully registered and checked in" : "Campers successfully registered and checked in", {
        duration: 5000,
        action: { label: "Undo", onClick: () => void undoLive(ids) },
      })
      reset()
      await refreshData(["camp", "records"])
    } else if (result.reason === "duplicate") setDuplicate({ same: result.matches ?? [], similar: [], proceed: () => undefined })
    else setDuplicate({ same: [], similar: result.matches ?? [], proceed: () => void submitLive(true) })
  }
  const undoLive = async (ids: string[]) => {
    try {
      for (const id of ids) await rpcOk("cancel_registration", { attendee: id })
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Failed to undo. Something went wrong on our end. Please try again.")
      return
    }
    toast.success("Registration successfully cancelled")
    await refreshData(["camp", "records"])
  }
  const submit = () => {
    if (liveMode) {
      void submitLive(false)
      return
    }
    const { same, similar } = batchDuplicates(camp, campers)
    if (same.length > 0 || similar.length > 0) {
      setDuplicate({ same, similar, proceed: finish })
      return
    }
    finish()
  }
  // The record is made when the overlay is dismissed or its 5 seconds end; only Undo cancels it.
  const commit = () => {
    registerWalkIns({
      camp,
      code,
      registeredById: currentUser.id,
      campers: campers.map((camper) => ({
        firstName: camper.firstName,
        lastName: camper.lastName,
        age: Number(camper.age),
        gender: camper.gender as "Male" | "Female",
        phone: camper.phone,
        baptised: camper.baptised === "Yes",
        fromMavuno: camper.fromMavuno === "Yes",
        campus: camper.campus,
        church: camper.church,
        medical: camper.medical ? camper.medicalDetails : "",
      })),
      contact: { firstName: contact.firstName.trim(), lastName: contact.lastName.trim(), phone: contact.phone.trim(), relationship: contact.relationship },
    })
  }
  const { pending, run } = useAction()
  const finish = async () => {
    // Without the database (the demo) the records are made here and the toast confirms.
    if (!(await run(() => undefined, "register the campers"))) return
    commit()
    toast.success(count === 1 ? "Camper successfully registered and checked in" : "Campers successfully registered and checked in")
    reset()
  }

  return (
    <main className="registration-buttons @container flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6">
      <EditionScope>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {running.length > 1 ? (
            <Tabs value={camp} onValueChange={switchCamp} className="w-full sm:w-fit">
              <TabsList>
                <TabsTrigger className="w-full" value="MYF">
                  {camps.MYF.label}
                </TabsTrigger>
                <TabsTrigger className="w-full" value="MYA">
                  {camps.MYA.label}
                </TabsTrigger>
              </TabsList>
            </Tabs>
          ) : (
            <p className="text-sm font-medium">{camps[camp].label}</p>
          )}
          <p className="text-sm text-muted-foreground tabular-nums">
            {formatNumber(settings.spotsUsed)} of {formatNumber(settings.camperLimit)} camper spots used. {formatNumber(spotsLeft)} left.
          </p>
        </div>

        <div className="grid gap-4 @7xl:grid-cols-[minmax(0,1fr)_28rem] @7xl:items-start">
          <div className="flex min-w-0 flex-col gap-4">
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle className="text-base">Select number of campers</CardTitle>
                <CardDescription>How many attendees are registering in this batch?</CardDescription>
                <CardAction>
                  <div className="flex items-center gap-2">
                    <Button type="button" size="icon" aria-label="Remove a camper" disabled={count <= 1} onClick={() => setCount(count - 1)}>
                      <IconMinus />
                    </Button>
                    <span
                      className="flex h-(--control-h) w-10 items-center justify-center rounded-(--control-radius) border bg-muted/40 text-sm tabular-nums"
                      aria-live="polite"
                    >
                      {count}
                    </span>
                    <Button type="button" size="icon" aria-label="Add a camper" disabled={count >= maxCount} onClick={() => setCount(count + 1)}>
                      <IconPlus />
                    </Button>
                  </div>
                </CardAction>
              </CardHeader>
            </Card>

            {campers.map((camper, index) => (
              <CamperCard
                key={index}
                camp={camp}
                camper={camper}
                number={index + 1}
                total={count}
                onChange={(patch) => updateCamper(index, patch)}
                onRemove={() => removeCamper(index)}
              />
            ))}

            <Card className="min-w-0">
              <CardHeader>
                <CardTitle className="text-base">Emergency contact</CardTitle>
              </CardHeader>
              <CardContent>
                <ContactFields camp={camp} contact={contact} campers={count} onChange={(patch) => setContact({ ...contact, ...patch })} />
              </CardContent>
            </Card>
          </div>

          <Card className="min-w-0 @7xl:sticky @7xl:top-4">
            <CardHeader>
              <CardTitle className="text-base">Payment</CardTitle>
              <CardDescription>Pay via M-Pesa, then enter the code from the SMS.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="rounded-2xl bg-muted/40 px-4 py-4 text-center">
                <div className="text-sm text-muted-foreground">Desk fee payment: Total amount due</div>
                <div className="py-1 text-xl font-bold text-camp-accent tabular-nums">KES {formatNumber(total)}</div>
                <div className="text-sm text-muted-foreground tabular-nums">
                  for {count} {count === 1 ? "participant" : "participants"}
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 rounded-2xl bg-muted/40 px-4 py-3 text-center text-sm sm:grid-cols-2">
                <div>
                  <div className="font-medium">Paybill number</div>
                  <div className="font-semibold text-camp-accent tabular-nums">{paybill.number}</div>
                </div>
                <div className="min-w-0">
                  <div className="font-medium">Account name</div>
                  <div className="break-words font-semibold text-camp-accent">{paybill.account}</div>
                </div>
              </div>
              <Field label="M-Pesa transaction code">
                <Input
                  className="bg-input/50 tabular-nums placeholder:text-muted-foreground/50"
                  placeholder="e.g UINKH7FJWL"
                  maxLength={10}
                  value={code}
                  onChange={(event) => setCode(codeCharactersOnly(event.target.value))}
                  {...codeNotice.boxEvents}
                />
                {code !== "" && !codeValid(code) && <FieldError>Please check your M-Pesa code and try again.</FieldError>}
                <ManualCodeNotice notice={codeNotice.notice} />
                {/* typed M-Pesa code */}
                {codeValid(code) && !liveMode && mpesaCodeUsed(code) && <FieldError>This M-Pesa code has already been used.</FieldError>}
              </Field>
              <div className="flex flex-col gap-2">
                <LoadingButton type="button" className="w-full" pending={pending} loadingLabel="Registering..." disabled={!valid} onClick={submit}>
                  Complete & auto check-in
                </LoadingButton>
                {campFull && (
                  <p className="text-center text-sm text-destructive">
                    {camp} is full. No more campers can be registered until a spot frees up or the limit is raised in Camp setup.
                  </p>
                )}
                {campRestricted && (
                  <p className="text-center text-sm text-muted-foreground">
                    Access will be granted on camp day. {camp} opens {opensIn(camp)}; only a Super admin can register a walk-in before then.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <LeaveGuard
          active={code !== "" || JSON.stringify(campers) !== JSON.stringify([emptyCamper()]) || JSON.stringify(contact) !== JSON.stringify(emptyContact())}
          unsaved={["Registration"]}
        />
        <DuplicateDialog state={duplicate} onClose={() => setDuplicate(null)} />
      </EditionScope>
    </main>
  )
}
