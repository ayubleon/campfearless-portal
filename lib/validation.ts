// GENERATED from packages/shared/src/validation.ts. Do not edit this copy: change the shared file, then run `node scripts/sync-shared.mjs`.
// The input rules every form shares, so a number or an email is accepted or rejected the same way everywhere.
// A Kenyan mobile number: 10 digits starting 07 or 01, or the same number with the country code (+254 712 345 678 or 254712345678),
// spaces allowed. It is saved as 07... or 01...: cleanPhone here, and clean_phone() in the database (migration 0078), which agree.
// Used for campers, contacts, staff and facilitators.
const withCountryCode = /^\+?254([17]\d{8})$/
export const cleanPhone = (value: string) => {
  const typed = value.replace(/\s/g, "")
  const local = withCountryCode.exec(typed)
  return local ? `0${local[1]}` : typed
}
export const phoneValid = (value: string) => /^0[17]\d{8}$/.test(cleanPhone(value))
export const phoneError = "Enter a 10-digit number starting with 07 or 01, or +254."
// A phone box takes digits and spaces, and a + only at the very start. Anything else says so straight away (the box isn't changed).
export const phoneCharactersValid = (value: string) => /^\s*\+?[\d\s]*$/.test(value)
export const phoneCharactersError = "Use numbers only."
// Long enough for the longest way a number is written: "+254 712 345 678".
export const phoneMaxChars = 16

// The shape of an id the database makes (a UUID), for checking an id that arrives in a request before it is passed on.
export const isUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())

// M-Pesa transaction codes are 10 upper case letters and digits.
export const mpesaCodeValid = (value: string) => /^[A-Z0-9]{10}$/.test(value)

// What is left of a typed code once everything but capital letters and digits is dropped, so a code pasted with spaces or a dash still fits the box.
export const codeCharactersOnly = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "")

// Length limits for typed text, so a long value can't break a table, a printout or a CSV. People's names (first, last, and the
// emergency contact's), a church or organisation, and the names of campuses, networks, roles and editions.
export const nameMaxChars = 30
export const churchMaxChars = 60
export const placeNameMaxChars = 40

// Who the emergency contact can be to the camper: the same choices for every camp, every form and the portal, most chosen first (counted
// on 29 Nov 2026: Parent 350, Other 118, Sibling 74, Legal Guardian 72, Relative 27). Legal Guardian sits beside Parent as the other
// responsible adult; Campus lead (new) comes before Relative because it is expected to take a good share of the many "Other" answers; Other
// stays last as the catch-all. The database accepts exactly these (migration 0077): change both together.
export const relationshipOptions = ["Parent", "Legal Guardian", "Sibling", "Campus lead", "Relative", "Other"]

// The characters a name may have: ordinary letters with their accents (A to Z and Latin-1 and Latin Extended-A, so Zoë, Muñoz, Ng'ang'a),
// spaces, hyphens, apostrophes and full stops. Numbers, emoji, icons, symbols and "fancy font" letters (𝓙𝓪𝓷𝓮, ｊａｎｅ, which are other
// characters that only look like letters) are not. A name is not changed as it is typed: the field says what is wrong and the form can't
// be sent until it is fixed. The database checks the same list (migration 0077): change both together.
const nameCharacters = /^[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u017F\u0300-\u036F '\u2019.-]*$/
export const nameValid = (text: string) => nameCharacters.test(text)
export const nameError = "Use letters only."

// A name starts with a capital and the rest is small letters: "john kamau" and "JOHN KAMAU" become "John Kamau", "o'brien" becomes "O'brien",
// "mary-jane" becomes "Mary-jane". One plain rule with no exceptions, so every screen spells a name the same way.
// supabase/migrations/0085_plain_name_capitals.sql applies the same rule in the database: change both together.
const titleWord = (word: string) => word.charAt(0).toLocaleUpperCase() + word.slice(1).toLowerCase()
export const toTitleCase = (value: string) => value.trim().replace(/\s+/g, " ").split(" ").map(titleWord).join(" ")
