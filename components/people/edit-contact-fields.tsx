"use client"

import { Field } from "@/components/common/field"
import { FieldError } from "@/components/registration/registration-fields"
import { Input } from "@/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select"
import {
  nameError,
  nameMaxChars,
  nameValid,
  phoneCharactersError,
  phoneCharactersValid,
  phoneError,
  phoneValid,
  relationshipOptions,
  toTitleCase,
} from "@/lib/validation"

export type ContactDraft = { firstName: string; lastName: string; phone: string; relationship: string }

export const sameContact = (a: ContactDraft, b: ContactDraft) =>
  a.firstName.trim() === b.firstName.trim() && a.lastName.trim() === b.lastName.trim() && a.phone.trim() === b.phone.trim() && a.relationship === b.relationship

export const contactDraftValid = (contact: ContactDraft) =>
  contact.firstName.trim() !== "" &&
  contact.lastName.trim() !== "" &&
  nameValid(contact.firstName) &&
  nameValid(contact.lastName) &&
  phoneValid(contact.phone) &&
  contact.relationship !== ""

// The emergency contact part of Edit details, laid out like the contact fields on the registration forms. `checked` turns the field messages on:
// the screen only checks a contact once it has been changed, so an older record that was saved before today's rules can still have its other
// details edited without being forced to fix the contact too.
export function EditContactFields({
  contact,
  checked,
  onChange,
}: {
  contact: ContactDraft
  checked: boolean
  onChange: (patch: Partial<ContactDraft>) => void
}) {
  const phoneProblem = checked && !phoneValid(contact.phone) ? (phoneCharactersValid(contact.phone) ? phoneError : phoneCharactersError) : ""
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 sm:gap-x-4">
      <Field label="First name">
        <Input
          className="bg-input/50"
          maxLength={nameMaxChars}
          aria-invalid={(checked && !nameValid(contact.firstName)) || undefined}
          value={contact.firstName}
          onChange={(event) => onChange({ firstName: event.target.value })}
          onBlur={(event) => onChange({ firstName: toTitleCase(event.target.value) })}
        />
        {checked && !nameValid(contact.firstName) && <FieldError>{nameError}</FieldError>}
      </Field>
      <Field label="Last name">
        <Input
          className="bg-input/50"
          maxLength={nameMaxChars}
          aria-invalid={(checked && !nameValid(contact.lastName)) || undefined}
          value={contact.lastName}
          onChange={(event) => onChange({ lastName: event.target.value })}
          onBlur={(event) => onChange({ lastName: toTitleCase(event.target.value) })}
        />
        {checked && !nameValid(contact.lastName) && <FieldError>{nameError}</FieldError>}
      </Field>
      <div className="col-span-2 sm:col-span-1">
        <Field label="Phone number">
          <Input
            inputMode="tel"
            className="bg-input/50 tabular-nums"
            aria-invalid={phoneProblem !== "" || undefined}
            value={contact.phone}
            onChange={(event) => onChange({ phone: event.target.value })}
          />
          {phoneProblem !== "" && <FieldError>{phoneProblem}</FieldError>}
        </Field>
      </div>
      <div className="col-span-2 sm:col-span-3">
        <Field label="Relationship">
          <Select value={contact.relationship} onValueChange={(relationship) => onChange({ relationship })}>
            <SelectTrigger className="w-full bg-input/50">
              <SelectValue placeholder="Choose a relationship" />
            </SelectTrigger>
            <SelectContent>
              {relationshipOptions.map((relationship) => (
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
