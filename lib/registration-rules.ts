// GENERATED from packages/shared/src/registration-rules.ts. Do not edit this copy: change the shared file, then run `node scripts/sync-shared.mjs`.
// The registration rules the portal, the public site and the database must all agree on, written once. The database has its own version of two of them
// (capitalise_sentences, and the fee a payment should add up to); supabase/tests/registration-rules.test.ts runs this file against those, so a change in one
// place that is not made in the other fails a test before it can reach a camper.

// Medical and special needs are one note now (campers and facilitators are no longer asked about special needs separately). Notes end up on printed lists, so they stay short.
export const medicalMaxChars = 40
// The subtitle of the Medical and special needs section, on every screen that has one.
export const medicalSubtitle = "Only name what affects the camper during camp."
// The words of the one card that collects it, on every form that has one.
export const medicalCard = {
  title: "Medical or Special needs",
  helper: "Check if this camper has a health condition, severe allergy, or needs support during camp.",
  detailsLabel: "Specify",
  placeholder: "e.g Asthma, Protein allergy, Epilepsy, Deaf",
}
// Campers on one M-Pesa code.
export const maxBatch = 10
// Facilitators are 18 or older.
export const facilitatorMinAge = 18

// Starts the text, and every sentence in it, with a capital letter ("asthma. needs inhaler" -> "Asthma. Needs inhaler"). Only the first letter of each sentence changes.
export const capitaliseSentences = (value: string) => value.replace(/(^\s*|[.!?]\s+)([a-z])/g, (_, lead: string, letter: string) => lead + letter.toUpperCase())
export const limitMedical = (value: string) => capitaliseSentences(value.slice(0, medicalMaxChars))

// A waiver or discount code takes a percentage off the first camper's fee (100% waives them). Rounded to the shilling like the database does.
export const discountedFee = (fee: number, percent: number) => Math.floor((fee * (100 - percent) + 50) / 100)
// What a batch of campers owes on one code: the first camper has the discount, the others pay the full fee.
export const registrationTotal = (fee: number, count: number, percent: number) => discountedFee(fee, percent) + fee * (count - 1)
