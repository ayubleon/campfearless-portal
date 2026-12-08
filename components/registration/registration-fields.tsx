"use client"

import {
  churchMaxChars,
  nameError,
  nameMaxChars,
  nameValid,
  phoneCharactersError,
  phoneCharactersValid,
  phoneError,
  phoneValid,
  toTitleCase,
} from "@/lib/validation"
import * as React from "react"
import { Trash2 } from "lucide-react"

import { limitMedical, medicalCard, medicalMaxChars, medicalSubtitle } from "@/lib/registration-rules"
import { activeCampuses } from "@/lib/campuses"
import { cn } from "@/lib/utils"
import { Field } from "@/components/common/field"
import { Button } from "@/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card"
import { Checkbox } from "@/ui/checkbox"
import { Input } from "@/ui/input"
import { Textarea } from "@/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select"
import { Camp, CamperForm, ContactForm, camps, ageLimits, ageValid } from "@/lib/registration-form"

const medicalEmphasis = "affects the camper during camp"

export function MedicalSubtitle() {
  const at = medicalSubtitle.indexOf(medicalEmphasis)
  return (
    <p className="mb-3 text-sm text-muted-foreground">
      {medicalSubtitle.slice(0, at)}
      <span className="font-semibold">{medicalEmphasis}</span>
      {medicalSubtitle.slice(at + medicalEmphasis.length)}
    </p>
  )
}

export function FieldError({ children }: { children: React.ReactNode }) {
  return <span className="text-sm font-normal text-destructive">{children}</span>
}

function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: T[]; value: T | ""; onChange: (value: T) => void }) {
  return (
    <div className="flex flex-col gap-2 text-sm font-medium">
      {label}
      <div className="registration-buttons flex gap-3">
        {options.map((option) => (
          <Button key={option} type="button" variant={value === option ? "default" : "outline"} onClick={() => onChange(option)}>
            {option}
          </Button>
        ))}
      </div>
    </div>
  )
}

function OptionCard({
  checked,
  title,
  helper,
  detailsLabel,
  placeholder,
  details,
  onToggle,
  onDetails,
}: {
  checked: boolean
  title: string
  helper: string
  detailsLabel: string
  placeholder: string
  details: string
  onToggle: () => void
  onDetails: (value: string) => void
}) {
  return (
    <label className="flex cursor-pointer flex-col gap-1 rounded-2xl border bg-muted/30 p-4 text-sm transition-colors focus-within:border-ring focus-within:ring-1 focus-within:ring-ring/20">
      <span className="flex items-start gap-2 font-medium">
        <Checkbox
          checked={checked}
          onCheckedChange={() => onToggle()}
          className="mt-0.5 border-foreground/15 data-checked:border-transparent bg-card dark:bg-input/30"
        />
        {title}
      </span>
      <span className="pl-6 text-muted-foreground">{helper}</span>
      <span
        className={cn(
          "-mx-1 -mb-1 grid overflow-hidden transition-[grid-template-rows,opacity,margin] duration-300 ease-out",
          checked ? "mt-2 grid-rows-[1fr] opacity-100" : "-mt-2 grid-rows-[0fr] opacity-0"
        )}
      >
        <span className="flex min-h-0 flex-col gap-2 px-1 pb-1">
          <span className="font-medium">{detailsLabel}</span>
          <Textarea
            className="min-h-16 resize-none bg-input/50 font-normal"
            maxLength={medicalMaxChars}
            placeholder={placeholder}
            value={details}
            onChange={(event) => onDetails(limitMedical(event.target.value))}
          />
          <span className="text-xs font-normal tabular-nums text-muted-foreground">
            {details.length} of {medicalMaxChars} characters
          </span>
        </span>
      </span>
    </label>
  )
}

function CamperFields({ camp, camper, onChange }: { camp: Camp; camper: CamperForm; onChange: (patch: Partial<CamperForm>) => void }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 sm:gap-x-4">
        <Field label="First name">
          <Input
            className="bg-input/50"
            maxLength={nameMaxChars}
            aria-invalid={!nameValid(camper.firstName) || undefined}
            value={camper.firstName}
            onChange={(event) => onChange({ firstName: event.target.value })}
            onBlur={(event) => onChange({ firstName: toTitleCase(event.target.value) })}
          />
          {!nameValid(camper.firstName) && <FieldError>{nameError}</FieldError>}
        </Field>
        <Field label="Last name">
          <Input
            className="bg-input/50"
            maxLength={nameMaxChars}
            aria-invalid={!nameValid(camper.lastName) || undefined}
            value={camper.lastName}
            onChange={(event) => onChange({ lastName: event.target.value })}
            onBlur={(event) => onChange({ lastName: toTitleCase(event.target.value) })}
          />
          {!nameValid(camper.lastName) && <FieldError>{nameError}</FieldError>}
        </Field>
        {ageLimits(camp).max !== null ? (
          <Field label="Age">
            <Select value={camper.age} onValueChange={(age) => onChange({ age })}>
              <SelectTrigger className="w-full bg-input/50">
                <SelectValue placeholder="Choose age" />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: (ageLimits(camp).max ?? 0) - ageLimits(camp).min + 1 }, (_, index) => String(ageLimits(camp).min + index)).map((age) => (
                  <SelectItem key={age} value={age}>
                    {age}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : (
          <Field label="Age">
            <Input
              inputMode="numeric"
              className="bg-input/50 tabular-nums"
              value={camper.age}
              onChange={(event) => onChange({ age: event.target.value.replace(/\D/g, "").slice(0, 2) })}
            />
            {camper.age !== "" && !ageValid(camp, camper.age) && (
              <FieldError>
                {camp} is for campers aged {ageLimits(camp).min} and above.
              </FieldError>
            )}
          </Field>
        )}
        <Choice label="Gender" options={["Male", "Female"]} value={camper.gender} onChange={(gender) => onChange({ gender })} />
        <Field label="Phone number">
          <Input
            inputMode="tel"
            className="bg-input/50 tabular-nums"
            aria-invalid={(camper.phone !== "" && !phoneValid(camper.phone)) || undefined}
            value={camper.phone}
            onChange={(event) => onChange({ phone: event.target.value })}
          />
          {camper.phone !== "" && !phoneValid(camper.phone) && (
            <FieldError>{phoneCharactersValid(camper.phone) ? phoneError : phoneCharactersError}</FieldError>
          )}
        </Field>
        <Choice label="Want to be baptised?" options={["Yes", "No"]} value={camper.baptised} onChange={(baptised) => onChange({ baptised })} />
      </div>

      <section className="pt-10">
        <h3 className="mb-3 text-base font-bold">Church campus</h3>
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 sm:gap-x-4">
          <Choice
            label="Are you from Mavuno?"
            options={["Yes", "No"]}
            value={camper.fromMavuno}
            onChange={(fromMavuno) => onChange({ fromMavuno, campus: "", church: "" })}
          />
          {camper.fromMavuno === "Yes" ? (
            <Field label="Select campus">
              <Select value={camper.campus} onValueChange={(campus) => onChange({ campus })}>
                <SelectTrigger className="w-full bg-input/50">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {activeCampuses().map((campus) => (
                    <SelectItem key={campus} value={campus}>
                      {campus}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          ) : (
            <Field label="Church or organisation">
              <Input className="bg-input/50" maxLength={churchMaxChars} value={camper.church} onChange={(event) => onChange({ church: event.target.value })} />
            </Field>
          )}
        </div>
      </section>

      <section className="pt-10">
        <h3 className="text-base font-bold">
          Medical or special needs <span className="text-sm font-normal text-muted-foreground">(optional)</span>
        </h3>
        <MedicalSubtitle />
        <div className="flex flex-col gap-4">
          <OptionCard
            checked={camper.medical}
            {...medicalCard}
            details={camper.medicalDetails}
            onToggle={() => onChange({ medical: !camper.medical })}
            onDetails={(medicalDetails) => onChange({ medicalDetails })}
          />
        </div>
      </section>
    </>
  )
}

export function CamperCard({
  camp,
  camper,
  number,
  total,
  onChange,
  onRemove,
}: {
  camp: Camp
  camper: CamperForm
  number: number
  total: number
  onChange: (patch: Partial<CamperForm>) => void
  onRemove: () => void
}) {
  return (
    <Card className="min-w-0 shrink-0">
      <CardHeader>
        <CardTitle className="text-base">Camper details</CardTitle>
        <CardDescription>Use the names on their legal documents.</CardDescription>
        {total > 1 && (
          <CardAction className="flex items-center gap-3">
            <span className="text-sm font-semibold text-attention tabular-nums">
              Camper {number}/{total}
            </span>
            {number > 1 && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={`Remove camper ${number}`}
                className="text-muted-foreground/70 hover:border-muted-foreground/70 hover:bg-transparent hover:text-destructive"
                onClick={onRemove}
              >
                <Trash2 />
              </Button>
            )}
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col">
        <CamperFields camp={camp} camper={camper} onChange={onChange} />
      </CardContent>
    </Card>
  )
}

// MYA adults see "Contact" instead of "Guardian"; the data saved is the same.
export function ContactFields({
  camp,
  contact,
  campers,
  onChange,
}: {
  camp: Camp
  contact: ContactForm
  campers: number
  onChange: (patch: Partial<ContactForm>) => void
}) {
  const contactLabel = camp === "MYF" ? "Guardian" : "Contact"
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 sm:gap-x-4">
      <Field label={`${contactLabel} first name`}>
        <Input
          className="bg-input/50"
          maxLength={nameMaxChars}
          aria-invalid={!nameValid(contact.firstName) || undefined}
          value={contact.firstName}
          onChange={(event) => onChange({ firstName: event.target.value })}
          onBlur={(event) => onChange({ firstName: toTitleCase(event.target.value) })}
        />
        {!nameValid(contact.firstName) && <FieldError>{nameError}</FieldError>}
      </Field>
      <Field label={`${contactLabel} last name`}>
        <Input
          className="bg-input/50"
          maxLength={nameMaxChars}
          aria-invalid={!nameValid(contact.lastName) || undefined}
          value={contact.lastName}
          onChange={(event) => onChange({ lastName: event.target.value })}
          onBlur={(event) => onChange({ lastName: toTitleCase(event.target.value) })}
        />
        {!nameValid(contact.lastName) && <FieldError>{nameError}</FieldError>}
      </Field>
      <div className="col-span-2 sm:col-span-1">
        <Field label="Phone number">
          <Input
            inputMode="tel"
            className="bg-input/50 tabular-nums"
            aria-invalid={(contact.phone !== "" && !phoneValid(contact.phone)) || undefined}
            value={contact.phone}
            onChange={(event) => onChange({ phone: event.target.value })}
          />
          {contact.phone !== "" && !phoneValid(contact.phone) && (
            <FieldError>{phoneCharactersValid(contact.phone) ? phoneError : phoneCharactersError}</FieldError>
          )}
        </Field>
      </div>
      <div className="col-span-2 sm:col-span-3">
        <Field label={campers === 1 ? "Relationship to camper" : "Relationship to campers"}>
          <Select value={contact.relationship} onValueChange={(relationship) => onChange({ relationship })}>
            <SelectTrigger className="w-full bg-input/50">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {camps[camp].relationships.map((relationship) => (
                <SelectItem key={relationship} value={relationship}>
                  {relationship}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
    </div>
  )
}
