"use client"

import { useResetState } from "@/lib/use-reset-state"
import { X } from "lucide-react"
import { toast } from "sonner"

import { ageValid } from "@/lib/registration-form"
import { limitMedical, medicalMaxChars } from "@/lib/registration-rules"
import { MedicalSubtitle } from "@/components/registration/registration-fields"
import { contactDraftValid, EditContactFields, sameContact, type ContactDraft } from "@/components/people/edit-contact-fields"
import { Field } from "@/components/common/field"
import { LoadingButton } from "@/components/common/loading-button"
import { useSession } from "@/components/session/session-provider"
import { rpcOk } from "@/lib/api"
import { campRecord, runningCamps } from "@/lib/camp-data"
import { servingChoices, type ServingChoice } from "@/lib/change-facilitator-team"
import { demoChangeFacilitatorTeam } from "@/lib/demo/demo-move"
import { liveMode } from "@/lib/supabase"
import { useAction } from "@/lib/use-action"
import { nameError, nameMaxChars, nameValid, phoneCharactersError, phoneCharactersValid, phoneError, phoneValid, toTitleCase } from "@/lib/validation"
import { cn } from "@/lib/utils"
import { Button } from "@/ui/button"
import { Checkbox } from "@/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { Input } from "@/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select"
import { Textarea } from "@/ui/textarea"

// The Edit camper details form, shared by the dashboard roster and Reports. It owns the draft, the rules (names, the camp's age limits,
// a valid phone), the save call and the success toast; the screen that opens it decides what to do once the details are saved (`onSaved`).
export type EditDraft = {
  id: string
  firstName: string
  lastName: string
  age: string
  gender: string
  phone: string
  baptized: string
  medical: boolean
  medicalDetails: string
  contact: ContactDraft
  // A facilitator's team and the camp they serve ("MYF", "MYA" or "Both"); both are empty for a camper.
  team: string
  serving: string
}
// What the age rule needs to know about the person: a facilitator is 18 or older (unless they were moved over from MYF as a camper under 18, whose recorded
// age may stay), a camper follows their camp's limits.
export type EditSubject = { role: "Camper" | "Facilitator"; camp: string }

export function EditCamperDialog({
  draft,
  subject,
  onClose,
  onSaved,
}: {
  draft: EditDraft | null
  subject: EditSubject | null
  onClose: () => void
  onSaved: (saved: EditDraft) => void
}) {
  const { can, isSuperAdmin } = useSession()
  const { pending, run } = useAction()
  const [value, setValue] = useResetState<EditDraft | null>(draft, draft)

  const ageError =
    !value || !subject
      ? ""
      : subject.role === "Facilitator"
        ? !/^\d{1,2}$/.test(value.age.trim()) || (Number(value.age) < 18 && value.age.trim() !== draft?.age.trim())
          ? "Facilitators are 18 or older."
          : ""
        : !ageValid(subject.camp as "MYF" | "MYA", value.age.trim())
          ? `${subject.camp} is for ages ${campRecord(subject.camp as "MYF" | "MYA").ageLabel.replace("Age ", "")}.`
          : ""
  const phoneProblem = !value || phoneValid(value.phone.trim()) ? "" : phoneCharactersValid(value.phone) ? phoneError : phoneCharactersError
  const isFacilitator = subject?.role === "Facilitator"
  // The contact is only checked once it has been changed, so an older record that was saved before today's rules can still have its other details edited.
  const contactChanged = Boolean(draft && value) && !sameContact(draft!.contact, value!.contact)
  const servingChanged = Boolean(draft && value) && isFacilitator && isSuperAdmin && draft!.serving !== value!.serving
  const valid =
    Boolean(value) &&
    value!.firstName.trim() !== "" &&
    value!.lastName.trim() !== "" &&
    nameValid(value!.firstName) &&
    nameValid(value!.lastName) &&
    !ageError &&
    !phoneProblem &&
    (!contactChanged || contactDraftValid(value!.contact))

  return (
    // Open is decided by the screen's `draft`, never by `value`: `value` deliberately keeps the old details after closing so the form doesn't blank out while it fades.
    <Dialog open={Boolean(draft)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)] gap-4 p-4 sm:max-w-[min(56rem,calc(100%-2rem))] sm:p-6"
      >
        <DialogHeader className="relative space-y-1 text-left">
          <DialogTitle className="text-base font-bold leading-none tracking-tight">Edit camper details</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">Use the names on their legal documents.</DialogDescription>
          <Button type="button" variant="ghost" size="icon" aria-label="Close edit camper details" className="absolute right-0 top-0" onClick={() => onClose()}>
            <X className="size-4" />
          </Button>
        </DialogHeader>
        {value && (
          <div className="flex min-h-0 flex-col">
            <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-1 sm:-mx-6 sm:px-6">
              <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 sm:gap-x-4">
                <label className="flex flex-col gap-2 text-sm font-medium">
                  First name
                  <Input
                    className="bg-input/50"
                    maxLength={nameMaxChars}
                    aria-invalid={!nameValid(value.firstName) || undefined}
                    value={value.firstName}
                    onChange={(event) => setValue({ ...value, firstName: event.target.value })}
                    onBlur={(event) => setValue({ ...value, firstName: toTitleCase(event.target.value) })}
                  />
                  {!nameValid(value.firstName) && <p className="text-sm font-normal text-destructive">{nameError}</p>}
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                  Last name
                  <Input
                    className="bg-input/50"
                    maxLength={nameMaxChars}
                    aria-invalid={!nameValid(value.lastName) || undefined}
                    value={value.lastName}
                    onChange={(event) => setValue({ ...value, lastName: event.target.value })}
                    onBlur={(event) => setValue({ ...value, lastName: toTitleCase(event.target.value) })}
                  />
                  {!nameValid(value.lastName) && <p className="text-sm font-normal text-destructive">{nameError}</p>}
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                  Age
                  <Input
                    inputMode="numeric"
                    className="bg-input/50 tabular-nums"
                    value={value.age}
                    onChange={(event) => setValue({ ...value, age: event.target.value })}
                  />
                  {ageError && <p className="text-sm font-normal text-destructive">{ageError}</p>}
                </label>
                <div className="flex flex-col gap-2 text-sm font-medium">
                  Gender
                  <div className="registration-buttons flex gap-3">
                    <Button type="button" variant={value.gender === "Male" ? "default" : "outline"} onClick={() => setValue({ ...value, gender: "Male" })}>
                      Male
                    </Button>
                    <Button type="button" variant={value.gender === "Female" ? "default" : "outline"} onClick={() => setValue({ ...value, gender: "Female" })}>
                      Female
                    </Button>
                  </div>
                </div>
                <label className="flex flex-col gap-2 text-sm font-medium">
                  Phone number
                  <Input
                    inputMode="tel"
                    className="bg-input/50 tabular-nums"
                    value={value.phone}
                    onChange={(event) => setValue({ ...value, phone: event.target.value })}
                  />
                  {phoneProblem && <p className="text-sm font-normal text-destructive">{phoneProblem}</p>}
                </label>
                <div className="flex flex-col gap-2 text-sm font-medium">
                  Want to be baptised?
                  <div className="registration-buttons flex gap-3">
                    <Button type="button" variant={value.baptized === "Yes" ? "default" : "outline"} onClick={() => setValue({ ...value, baptized: "Yes" })}>
                      Yes
                    </Button>
                    <Button type="button" variant={value.baptized === "No" ? "default" : "outline"} onClick={() => setValue({ ...value, baptized: "No" })}>
                      No
                    </Button>
                  </div>
                </div>
                {isFacilitator && (
                  <div className="col-span-2 sm:col-span-1">
                    <Field label="Camps served">
                      {/* Only a Super admin can move a facilitator between camps, because it takes up a camp's places; others see where they serve. */}
                      <Select disabled={!isSuperAdmin} value={value.serving} onValueChange={(serving) => setValue({ ...value, serving })}>
                        <SelectTrigger aria-label="Camps served" className="w-full bg-input/50">
                          <SelectValue placeholder="Choose a camp" />
                        </SelectTrigger>
                        <SelectContent>
                          {servingChoices(runningCamps(), draft?.serving ?? "").map((choice) => (
                            <SelectItem key={choice} value={choice}>
                              {choice === "Both" ? "Both camps" : choice}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  </div>
                )}
              </div>
              <section className="pt-10">
                <h3 className="mb-3 text-base font-bold">Emergency contact</h3>
                <EditContactFields
                  contact={value.contact}
                  checked={contactChanged}
                  onChange={(patch) => setValue({ ...value, contact: { ...value.contact, ...patch } })}
                />
              </section>
              <section className="pt-10">
                <h3 className="text-base font-bold">Medical or special needs</h3>
                <MedicalSubtitle />
                <div className="flex flex-col gap-4">
                  <label className="flex cursor-pointer flex-col gap-1 rounded-2xl border bg-muted/30 p-4 text-sm transition-colors focus-within:border-ring focus-within:ring-1 focus-within:ring-ring/20">
                    <span className="flex items-start gap-2 font-medium">
                      <Checkbox
                        checked={value.medical}
                        onCheckedChange={(checked) => setValue({ ...value, medical: checked === true })}
                        className="mt-0.5 border-foreground/15 data-checked:border-transparent bg-card dark:bg-input/30"
                      />
                      Medical or Special needs
                    </span>
                    <span className="pl-6 text-muted-foreground">
                      Check if this camper has a health condition, severe allergy, or needs support during camp.
                    </span>
                    <span
                      className={cn(
                        "-mx-1 -mb-1 grid overflow-hidden transition-[grid-template-rows,opacity,margin] duration-300 ease-out",
                        value.medical ? "mt-2 grid-rows-[1fr] opacity-100" : "-mt-2 grid-rows-[0fr] opacity-0"
                      )}
                    >
                      <span className="flex min-h-0 flex-col gap-2 px-1 pb-1">
                        <span className="font-medium">Specify</span>
                        <Textarea
                          className="min-h-16 resize-none bg-input/50 font-normal"
                          maxLength={medicalMaxChars}
                          placeholder="e.g Asthma, Protein allergy, Epilepsy, Deaf"
                          value={value.medicalDetails}
                          onChange={(event) => setValue({ ...value, medicalDetails: limitMedical(event.target.value) })}
                        />
                        <span className="text-xs font-normal tabular-nums text-muted-foreground">
                          {value.medicalDetails.length} of {medicalMaxChars} characters
                        </span>
                      </span>
                    </span>
                  </label>
                </div>
              </section>
            </div>
            <DialogFooter className="-mx-4 -mb-4 mt-4 shrink-0 flex-row sm:mt-6 justify-end gap-3 px-4 py-4 sm:-mx-6 sm:-mb-6 sm:px-6">
              <Button type="button" variant="outline" onClick={() => onClose()}>
                Cancel
              </Button>
              <LoadingButton
                type="button"
                pending={pending}
                loadingLabel="Saving..."
                disabled={!valid}
                onClick={async () => {
                  if (!value) return
                  const ok = await run(async () => {
                    if (liveMode) {
                      // Roles without view-medical never saw the notes, so they send nothing for them and the server leaves them alone.
                      const notes = can("view-medical")
                      await rpcOk("edit_attendee", {
                        attendee: value.id,
                        first: value.firstName.trim(),
                        last: value.lastName.trim(),
                        age: Number(value.age),
                        gender: value.gender,
                        phone: value.phone.trim(),
                        baptised: value.baptized === "Yes",
                        medical: notes ? (value.medical ? value.medicalDetails.trim() : "") : null,
                      })
                      if (contactChanged)
                        await rpcOk("edit_attendee_contact", {
                          attendee: value.id,
                          first: value.contact.firstName.trim(),
                          last: value.contact.lastName.trim(),
                          phone: value.contact.phone.trim(),
                          relationship: value.contact.relationship,
                        })
                      if (servingChanged) await rpcOk("change_facilitator_team", { facilitator: value.id, team: value.team, serving: value.serving })
                    } else if (servingChanged) demoChangeFacilitatorTeam(value.id, { team: value.team, serving: value.serving as ServingChoice })
                  }, "update the details")
                  if (!ok) return
                  onSaved(value)
                  onClose()
                  toast.success("Camper details successfully updated")
                }}
              >
                Save changes
              </LoadingButton>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
