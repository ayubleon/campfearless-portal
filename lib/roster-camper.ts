import { campers as campersRecords, facilitators as facilitatorRecords, fullName, paymentOf } from "@/lib/records"
import { currentEditionIds } from "@/lib/editions"
import type { LiveRoster } from "@/lib/roster-live"
import { matchesSearch } from "@/lib/search-match"

// The roster shows the open edition's campers from the shared records (lib/records.ts), the same people Reports, Waivers and Payments list.
export type RosterCamper = {
  id: string
  name: string
  ageLine: string
  contactFirstName: string
  contactLastName: string
  contactName: string
  contactPhone: string
  contactRelationship: string
  phone: string
  campus: string
  status: string
  medical: string
  camp: string
  waived: boolean
  mpesaCode: string
  age: number
  gender: string
  baptised: boolean
  role: "Camper" | "Facilitator"
  team: string
  exitAt?: string
  tribe?: string
  tribeColour?: string
  phoneTaken: boolean
  phoneItems: string // what came with the phone, one item per line; "" when nothing was listed
}

// Campers of the youth camp aren't meant to bring phones, so checking one in asks whether they handed one in.
const youthCamp = "MYF"
export const asksAboutPhone = (person: Pick<RosterCamper, "role" | "camp">) => person.role === "Camper" && person.camp === youthCamp

// The roster search: by name, emergency contact or M-Pesa code, or by the person's or their contact's phone number.
export const matchesRosterSearch = (camper: RosterCamper, query: string) =>
  matchesSearch(query, [camper.name, camper.contactName, camper.mpesaCode], [camper.phone, camper.contactPhone])

// Every camper of the open edition, including walk-ins registered since the page loaded.
export const buildCampers = (live: LiveRoster | null): RosterCamper[] => [
  ...(live ? live.campers : campersRecords)
    .filter((camper) => live || currentEditionIds.includes(camper.editionId))
    .map((camper): RosterCamper => ({
      id: camper.id,
      name: fullName(camper),
      ageLine: `Age: ${camper.age} - ${camper.gender}`,
      contactFirstName: camper.contact.firstName,
      contactLastName: camper.contact.lastName,
      contactName: fullName(camper.contact),
      contactPhone: camper.contact.phone,
      contactRelationship: camper.contact.relationship,
      phone: camper.phone,
      campus: camper.campus,
      status: camper.status,
      medical: camper.medical || "-",
      camp: camper.camp,
      waived: Boolean(camper.waiver),
      mpesaCode: camper.mpesaCode ?? paymentOf(camper)?.code ?? "",
      age: camper.age,
      gender: camper.gender,
      baptised: camper.baptised,
      role: "Camper",
      team: "",
      exitAt: camper.exitAt,
      tribe: camper.tribe ?? undefined,
      tribeColour: camper.tribeColour ?? undefined,
      phoneTaken: Boolean(camper.phoneTaken),
      phoneItems: camper.phoneItems ?? "",
    })),
  // Facilitators are at camp too, so they are on the roster (they are not counted as campers in the charts).
  ...(live ? live.facilitators : facilitatorRecords)
    .filter((facilitator) => live || currentEditionIds.includes(facilitator.editionId))
    .map((facilitator): RosterCamper => ({
      id: facilitator.id,
      name: fullName(facilitator),
      ageLine: `Age: ${facilitator.age} - ${facilitator.gender}`,
      contactFirstName: facilitator.contact.firstName,
      contactLastName: facilitator.contact.lastName,
      contactName: fullName(facilitator.contact),
      contactPhone: facilitator.contact.phone,
      contactRelationship: facilitator.contact.relationship,
      phone: facilitator.phone,
      campus: facilitator.campus,
      status: facilitator.status,
      medical: facilitator.medical || "-",
      camp: facilitator.camp,
      waived: facilitator.feeWaived,
      mpesaCode: "",
      age: facilitator.age,
      gender: facilitator.gender,
      baptised: false,
      role: "Facilitator",
      phoneTaken: false,
      phoneItems: "",
      team: facilitator.team,
      exitAt: facilitator.exitAt,
    })),
]
