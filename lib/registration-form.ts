import { nameValid, relationshipOptions, mpesaCodeValid, phoneValid } from "@/lib/validation"
import { findDuplicates, type DuplicateMatch } from "@/lib/records"

import { invitedCampus } from "@/lib/campuses"
import { campRecord } from "@/lib/camp-data"

export type Camp = "MYF" | "MYA"

export type CamperForm = {
  firstName: string
  lastName: string
  age: string
  gender: "" | "Male" | "Female"
  phone: string
  baptised: "" | "Yes" | "No"
  fromMavuno: "Yes" | "No"
  campus: string
  church: string
  medical: boolean
  medicalDetails: string
}

export type ContactForm = { firstName: string; lastName: string; phone: string; relationship: string }

// Name, dates, fee, limit and spots used come from the camp records (the same ones Camp setup edits). Each is read from the record every time, because
// the database replaces a record's `details` after sign-in and after every Camp setup save; a value copied once would keep showing the starting fee and limit.
const fromRecord = (id: Camp, relationships: string[]) => {
  const record = campRecord(id)
  return {
    get label() {
      return record.label
    },
    get spotsUsed() {
      return record.spotsUsed
    },
    get camperLimit() {
      return record.details.camperLimit
    },
    get walkInFee() {
      return record.details.walkInFee
    },
    get campStart() {
      return record.details.campStart
    },
    get campEnd() {
      return record.details.campEnd
    },
    relationships,
  }
}

export const camps: Record<
  Camp,
  { label: string; spotsUsed: number; camperLimit: number; walkInFee: number; campStart: Date | null; campEnd: Date | null; relationships: string[] }
> = {
  MYF: fromRecord("MYF", relationshipOptions),
  MYA: fromRecord("MYA", relationshipOptions),
}

export const emptyCamper = (): CamperForm => ({
  firstName: "",
  lastName: "",
  age: "",
  gender: "",
  phone: "",
  baptised: "",
  fromMavuno: "Yes",
  campus: "",
  church: "",
  medical: false,
  medicalDetails: "",
})

export const emptyContact = (): ContactForm => ({ firstName: "", lastName: "", phone: "", relationship: "" })

export const codeValid = mpesaCodeValid

// A camp's age limits come from its record (Camp setup). With an upper limit the age is chosen from a list; without one it is typed.
export const ageLimits = (camp: Camp) => {
  const { ageMin, ageMax } = campRecord(camp)
  return { min: ageMin, max: ageMax }
}

export const ageValid = (camp: Camp, age: string) => {
  const { min, max } = ageLimits(camp)
  return /^\d{1,2}$/.test(age) && Number(age) >= min && (max === null || Number(age) <= max)
}

export function camperValid(camp: Camp, camper: CamperForm) {
  return (
    camper.firstName.trim() !== "" &&
    camper.lastName.trim() !== "" &&
    nameValid(camper.firstName) &&
    nameValid(camper.lastName) &&
    ageValid(camp, camper.age) &&
    camper.gender !== "" &&
    camper.baptised !== "" &&
    phoneValid(camper.phone) &&
    (camper.fromMavuno === "Yes" ? camper.campus !== "" : camper.church.trim() !== "")
  )
}

// The same person can't be registered twice in an edition; the batch itself is checked too. Used by walk-ins and by waivers.
export function batchDuplicates(camp: Camp, campers: CamperForm[]) {
  const candidates = campers.map((camper) => ({
    firstName: camper.firstName,
    lastName: camper.lastName,
    age: Number(camper.age),
    phone: camper.phone,
    campus: camper.fromMavuno === "Yes" ? camper.campus : invitedCampus,
  }))
  const found = candidates.flatMap((candidate) => findDuplicates(candidate))
  const inBatch = candidates.flatMap((candidate, index) =>
    candidates
      .slice(index + 1)
      .filter(
        (other) =>
          `${other.firstName} ${other.lastName}`.trim().toLowerCase() === `${candidate.firstName} ${candidate.lastName}`.trim().toLowerCase() &&
          other.age === candidate.age
      )
      .map((): DuplicateMatch => ({
        kind: "same",
        who: `${candidate.firstName} ${candidate.lastName}`,
        role: `${camp} camper`,
        reason: `${candidate.firstName} ${candidate.lastName} is in this batch twice.`,
      }))
  )
  const same = [...found.filter((match) => match.kind === "same"), ...inBatch]
  const similar = found.filter((match) => match.kind === "similar")
  return { same, similar }
}

export const contactValid = (contact: ContactForm) =>
  contact.firstName.trim() !== "" &&
  contact.lastName.trim() !== "" &&
  nameValid(contact.firstName) &&
  nameValid(contact.lastName) &&
  phoneValid(contact.phone) &&
  contact.relationship !== ""
