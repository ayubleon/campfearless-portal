// Waiver and discount codes: staff make a batch for one campus, or for facilitators (how many, what percentage off) and the database makes the random codes. A code works
// once, for one camper (the first on a registration), in the open edition. 100% off waives that camper. These are the pure helpers; the calls to the
// database are in components/discounts/discount-codes.tsx.
export type DiscountCode = {
  id: string
  batchId: string
  edition: string
  campus: string
  code: string // eight letters and numbers, no dash
  percent: number
  createdAt: Date
  voided: boolean
  usedAt: Date | null
  usedBy: string | null
  usedCamp: UsedCamp | null // the camp of the person who used it; a facilitator serving both camps is "Both"
  batchPassword?: string | null // the campus lead's password for the batch (100% batches of a campus only); every code of the batch carries the same one
}
export type UsedCamp = "MYF" | "MYA" | "Both"

// What the Campus column shows for a facilitator code: these codes belong to no campus, and any facilitator can use one.
export const facilitatorsLabel = "Facilitators"

export type CodeStatus = "Unused" | "Used" | "Voided"
export const codeStatus = (code: DiscountCode): CodeStatus => (code.usedAt ? "Used" : code.voided ? "Voided" : "Unused")

// Codes are shown in two groups of four so they are easy to read out and type: K7TQ-9MX3.
export const showCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`

const maxCodesPerBatch = 200

// The page a campus lead registers a waiver batch on, and the only batches that have a password: 100% off, for a campus.
export const campusRegistrationPage = "https://campfearless.app/discounts"

// The message staff send to a campus lead: the warning first, then the page, then the password on its own line so it can be selected cleanly.
export const campusPasswordMessage = (password: string) =>
  `⚠️ For the campus lead only. Please don't share this password.\n\nRegister your campers at ${campusRegistrationPage}\nPassword: ${password}`
export const hasCampusPassword = (campus: string, percent: number) => percent === 100 && campus !== facilitatorsLabel
export const percentLabel = (percent: number) => (percent === 100 ? "100% (waived)" : `${percent}% off`)

export type Batch = {
  id: string
  edition: string
  campus: string
  percent: number
  createdAt: Date
  codes: DiscountCode[]
  password: string | null
  used: number
  voided: number
  unused: number
}

// One row per batch, newest first.
export function groupBatches(codes: DiscountCode[]): Batch[] {
  const byBatch = new Map<string, DiscountCode[]>()
  for (const code of codes) byBatch.set(code.batchId, [...(byBatch.get(code.batchId) ?? []), code])
  return [...byBatch.entries()]
    .map(([id, list]) => {
      const used = list.filter((code) => code.usedAt).length
      const voided = list.filter((code) => !code.usedAt && code.voided).length
      return {
        id,
        edition: list[0].edition,
        campus: list[0].campus,
        percent: list[0].percent,
        createdAt: list[0].createdAt,
        codes: [...list].sort((a, b) => a.code.localeCompare(b.code)),
        password: list[0].batchPassword ?? null,
        used,
        voided,
        unused: list.length - used - voided,
      }
    })
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
}

// Which batches the list shows: the ones with codes still to hand out (the default, so finished batches don't crowd the list), the ones with none left, or all.
export type BatchView = "active" | "used-up" | "all"
export const batchHasCodesLeft = (batch: Batch) => batch.unused > 0
export function batchesInView(batches: Batch[], view: BatchView): Batch[] {
  if (view === "all") return batches
  return batches.filter((batch) => batchHasCodesLeft(batch) === (view === "active"))
}

export function validBatchRequest(quantity: number, percent: number, campus: string): string {
  if (!campus) return "Choose a campus."
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > maxCodesPerBatch) return `Make between 1 and ${maxCodesPerBatch} codes.`
  if (!Number.isInteger(percent) || percent < 1 || percent > 100) return "The discount must be between 1% and 100%."
  return ""
}

// Demo mode (no database): the same random alphabet as the database, with no 0, O, 1, I or L.
const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
export function randomCode(random: () => number = Math.random): string {
  let out = ""
  for (let i = 0; i < 8; i++) out += alphabet[Math.floor(random() * alphabet.length)]
  return out
}

// Demo mode: a campus password such as JUJA-4K7P-9XQ2 (the campus's first four letters, then two groups of four, from the same alphabet as the codes).
export function randomCampusPassword(campus: string, random: () => number = Math.random): string {
  const group = () => Array.from({ length: 4 }, () => alphabet[Math.floor(random() * alphabet.length)]).join("")
  const start = campus
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .padEnd(4, "X")
    .slice(0, 4)
  return `${start}-${group()}-${group()}`
}
