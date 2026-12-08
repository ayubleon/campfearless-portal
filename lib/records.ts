// The camper, payment, waiver and facilitator records. The backend will serve these. Dashboard, Reports, Waivers and
// Payments all read their rows from here, so a person has one name, age, campus and status wherever they appear.
// A waiver is not a separate person: it is a camper whose `waiver` is set. A payment is one M-Pesa code that can cover
// several campers (`paymentId`). Fees and totals are worked out from the camp records, never stored on a row.
import { campRecord, type CampId } from "@/lib/camp-data"
import { invitedCampus } from "@/lib/campuses"
import { currentEditionIds, facilitatorFeeOf } from "@/lib/editions"
import { seedDemoTribes } from "@/lib/demo/demo-tribes"
import { buildSampleRecords } from "@/lib/demo/sample-records"
import { initialRoles, isFacilitatorTeam } from "@/lib/staff"
import { liveMode } from "@/lib/supabase"

export type Gender = "Male" | "Female"
export type CamperStatus = "Registered" | "Checked in" | "Checked out"
export type PaymentStatus = "pending" | "verified" | "flagged"
export type Channel = "Online" | "Walk-in" // Online: self-service through the welcome page link. Walk-in: captured by staff in the portal.

export type Payment = {
  id: string
  editionId: string
  code: string // the M-Pesa transaction code, unique
  amountOnSms: number | null // typed in by hand from the M-Pesa message
  status: PaymentStatus
}

export type Camper = {
  id: string
  editionId: string
  camp: CampId
  firstName: string
  lastName: string
  age: number
  gender: Gender
  phone: string
  baptised: boolean
  fromMavuno: boolean
  campus: string
  church: string // only when the camper is not from Mavuno
  medical: string // "" when none
  contact: { firstName: string; lastName: string; phone: string; relationship: string }
  channel: Channel
  registeredById: string | null // the staff user who captured it; null for online self-service
  paymentId: string | null // null for waivers, which pay nothing. "Waived" = fee 100% off; "discount" = any percentage off (see docs/design-rules.md)
  waiver: { issuedAt: Date; issuedById: string | null; source: "Walk-in" | "In advance" } | null
  status: CamperStatus
  mpesaCode?: string // only on records from the server, which has no separate payments list here
  exitAt?: string // when an exit permit was last issued (server records)
  registeredAt?: string // when the registration was made, an ISO time (the registration's created_at); the sample data gets one too
  discountPercent?: number // the percentage off a waiver or discount code gave (0 or missing: no code); 100 waives the fee
  tribeId?: string | null // the tribe the camper is in (server records); null or missing until they have one
  tribe?: string | null
  tribeColour?: string | null // "#rrggbb"
  phoneTaken?: boolean // the camper handed a phone in at check-in (migration 0082)
  phoneItems?: string // what came with the phone, one item per line (migration 0096)
}

export type Facilitator = {
  id: string
  editionId: string
  firstName: string
  lastName: string
  age: number
  gender: Gender
  phone: string
  team: string // a role that can't sign in (Users and roles)
  camp: CampId | "Both" // chosen when registering: "Both" serves MYF and MYA
  campus: string
  contact: { firstName: string; lastName: string; phone: string; relationship: string }
  status: CamperStatus
  medical: string
  feeWaived: boolean
  discountPercent?: number // the percentage off a facilitator discount code gave (0 or missing: no code); 100 waives the fee
  paymentId: string | null // the M-Pesa payment of the facilitator fee; null when the fee is waived
  carriedFee?: number | null // set only for someone moved over from the campers: the camper fee they paid counts as their whole fee
  exitAt?: string // when an exit permit was last issued (server records)
  registeredAt?: string // when the registration was made, an ISO time
}

export const fullName = (person: { firstName: string; lastName: string }) => `${person.firstName} ${person.lastName}`.trim()

const [openEdition] = currentEditionIds

// The made-up records belong to the demo and the tests only (lib/demo/sample-records.ts). The live portal starts with empty lists and fills them from
// the database, so a failed load can never show invented people as if they were real.
const sample = liveMode ? null : buildSampleRecords()
export const payments: Payment[] = sample?.payments ?? []
export const campers: Camper[] = sample?.campers ?? []
if (sample) seedDemoTribes(campers)
export const facilitators: Facilitator[] = sample?.facilitators ?? []

// What one camper owes: nothing for a waiver, otherwise the online or walk-in fee of their camp.
export type Fees = { onlineFee: number; walkInFee: number }
const feeFor = (camper: Camper, feesOf: (camp: CampId) => Fees = (camp) => campRecord(camp).details) => {
  if (camper.waiver) return 0
  const fees = feesOf(camper.camp)
  return camper.channel === "Online" ? fees.onlineFee : fees.walkInFee
}
export const campersOfPayment = (paymentId: string) => campers.filter((camper) => camper.paymentId === paymentId)
export const facilitatorsOfPayment = (paymentId: string) => facilitators.filter((facilitator) => facilitator.paymentId === paymentId)
// What one facilitator owes, the same sum the database makes (expected_for_payment): a fee carried over from their camper registration, or
// nothing when waived, or the edition's facilitator fee less any code.
const facilitatorFeeFor = (facilitator: Facilitator, facilitatorFee: (editionId: string) => number) => {
  if (facilitator.carriedFee != null) return facilitator.carriedFee
  if (facilitator.feeWaived) return 0
  return Math.floor((facilitatorFee(facilitator.editionId) * (100 - (facilitator.discountPercent ?? 0)) + 50) / 100)
}
// What one code should add up to: each camper's fee plus each facilitator's fee.
export const expectedTotal = (
  covered: Camper[],
  serving: Facilitator[],
  feesOf?: (camp: CampId) => Fees,
  facilitatorFee: (editionId: string) => number = facilitatorFeeOf
) =>
  covered.reduce((total, camper) => total + feeFor(camper, feesOf), 0) +
  serving.reduce((total, facilitator) => total + facilitatorFeeFor(facilitator, facilitatorFee), 0)
export const expectedForPayment = (paymentId: string) => expectedTotal(campersOfPayment(paymentId), facilitatorsOfPayment(paymentId))
export const paymentOf = (person: { paymentId: string | null }) => payments.find((payment) => payment.id === person.paymentId) ?? null

// Facilitator teams: the roles that show in the facilitator list (see `isFacilitatorTeam`).
export const facilitatorTeams = initialRoles.filter(isFacilitatorTeam).map((role) => role.name)

// Duplicate check: the same person must not be registered twice in one edition, as a camper or as a facilitator.
// "same" blocks the registration; "similar" only warns staff, because family members can share a phone and two people can share a name.
export type DuplicateCandidate = { firstName: string; lastName: string; age: number; phone: string; campus: string }
export type DuplicateMatch = { kind: "same" | "similar"; who: string; role: string; reason: string }

const norm = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ")
const digitsOnly = (value: string) => value.replace(/\s/g, "")

export type DuplicateSource = { campers: Camper[]; facilitators: Facilitator[] }
export function findDuplicates(candidate: DuplicateCandidate, editionId = openEdition, source: DuplicateSource = { campers, facilitators }): DuplicateMatch[] {
  const people = [
    ...source.campers
      .filter((camper) => camper.editionId === editionId)
      .map((camper) => ({ name: fullName(camper), age: camper.age, phone: camper.phone, campus: camper.campus, role: `${camper.camp} camper` })),
    ...source.facilitators
      .filter((facilitator) => facilitator.editionId === editionId)
      .map((facilitator) => ({ name: fullName(facilitator), age: facilitator.age, phone: facilitator.phone, campus: facilitator.campus, role: "facilitator" })),
  ]
  const name = norm(fullName(candidate))
  return people.flatMap((person): DuplicateMatch[] => {
    const sameName = norm(person.name) === name
    const samePhone = candidate.phone !== "" && digitsOnly(person.phone) === digitsOnly(candidate.phone)
    const sameCampus = candidate.campus !== "" && norm(person.campus) === norm(candidate.campus)
    if (sameName && (samePhone || (person.age === candidate.age && sameCampus)))
      return [
        {
          kind: "same",
          who: person.name,
          role: person.role,
          reason: `${person.name} is already registered as ${/^[aeiou]/i.test(person.role) ? "an" : "a"} ${person.role}.`,
        },
      ]
    if (samePhone)
      return [{ kind: "similar", who: person.name, role: person.role, reason: `The phone number is the same as ${person.name}'s (${person.role}).` }]
    if (sameName && sameCampus)
      return [
        {
          kind: "similar",
          who: person.name,
          role: person.role,
          reason: `The name and campus match ${person.name} (${person.role}), but the age or phone differs.`,
        },
      ]
    return []
  })
}

// M-Pesa codes never repeat, so a code already on a payment (in any edition) can't be used again.
export const mpesaCodeUsed = (code: string) => payments.some((payment) => payment.code === code)

// A walk-in registration at the desk: the campers join the open edition already checked in, on one new M-Pesa code that
// Payments then verifies. In the prototype this adds to the sample arrays above, so Dashboard, Payments and Reports show them.
export type WalkInInput = {
  camp: CampId
  code: string
  registeredById: string
  campers: {
    firstName: string
    lastName: string
    age: number
    gender: Gender
    phone: string
    baptised: boolean
    fromMavuno: boolean
    campus: string
    church: string
    medical: string
  }[]
  contact: Camper["contact"]
}

export function registerWalkIns(input: WalkInInput) {
  const stamp = Date.now()
  const paymentId = `w-p-${stamp}`
  payments.push({ id: paymentId, editionId: openEdition, code: input.code, amountOnSms: null, status: "pending" })
  input.campers.forEach((camper, index) => {
    campers.push({
      id: `w-c-${stamp}-${index}`,
      editionId: openEdition,
      camp: input.camp,
      firstName: camper.firstName.trim(),
      lastName: camper.lastName.trim(),
      age: camper.age,
      gender: camper.gender,
      phone: camper.phone.trim(),
      baptised: camper.baptised,
      fromMavuno: camper.fromMavuno,
      // Not from Mavuno: whatever church they typed, their campus is Invited.
      campus: camper.fromMavuno ? camper.campus : invitedCampus,
      church: camper.fromMavuno ? "" : camper.church.trim(),
      medical: camper.medical.trim(),
      contact: input.contact,
      channel: "Walk-in",
      registeredById: input.registeredById,
      paymentId,
      waiver: null,
      status: "Checked in",
    })
  })
}
