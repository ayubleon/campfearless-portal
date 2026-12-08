import { rpcCall } from "@/lib/api"
import { discountCodesShape, expectShape } from "@/lib/answer-shapes"
import { toCsv } from "@/lib/csv"
import { campusesByNetwork, isCampusDeleted } from "@/lib/campuses"
import { codeStatus, facilitatorsLabel, showCode, type Batch, type DiscountCode } from "@/lib/discount-codes"
import { cachedLoad } from "@/lib/page-cache"
import { editions } from "@/lib/editions"
import { liveMode } from "@/lib/supabase"

// Demo mode has no database, so the codes made in this session are kept here.
// It starts with a few sample batches (one campus with a 100% and a 50% batch) so the table and its grouping can be judged.
const sampleUsers: { name: string; camp: NonNullable<DiscountCode["usedCamp"]> }[] = [
  { name: "Victor Alpha", camp: "MYF" },
  { name: "Joan Waeni", camp: "MYA" },
  { name: "Lorene Masila", camp: "MYF" },
  { name: "Brayan Mbogo", camp: "MYA" },
  { name: "John Kabuki", camp: "MYA" },
]
const sampleBatch = (
  batchId: string,
  campus: string,
  percent: number,
  count: number,
  used: number,
  created: Date,
  batchPassword: string | null = null
): DiscountCode[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `${batchId}-${index}`,
    batchId,
    edition: "December 2026",
    campus,
    code: `${batchId
      .toUpperCase()
      .replace(/[^A-Z]/g, "")
      .padEnd(4, "X")
      .slice(0, 4)}${String(1000 + index * 37).slice(-4)}`.replace(/[01OIL]/g, "7"),
    percent,
    createdAt: created,
    batchPassword,
    voided: false,
    usedAt: index < used ? new Date(created.getTime() + (index + 1) * 3_600_000) : null,
    usedBy: index < used ? sampleUsers[index % sampleUsers.length].name : null,
    usedCamp: index < used ? sampleUsers[index % sampleUsers.length].camp : null,
  }))

let demoCodes: DiscountCode[] = [
  ...sampleBatch("sb-lav-full", "Lavington", 100, 10, 9, new Date(2026, 10, 9, 10, 12), "LAVI-7QXM-4TK9"),
  ...sampleBatch("sb-lav-half", "Lavington", 50, 10, 3, new Date(2026, 10, 7, 14, 40)),
  ...sampleBatch("sb-juja-full", "Juja", 100, 15, 4, new Date(2026, 10, 8, 9, 5), "JUJA-4K7P-9XQ2"),
  ...sampleBatch("sb-mwan-quarter", "Mwangaza", 25, 5, 0, new Date(2026, 10, 5, 16, 30)),
  ...sampleBatch("sb-fac-full", facilitatorsLabel, 100, 5, 2, new Date(2026, 10, 10, 11, 0)),
]
export const addDemoCodes = (added: DiscountCode[]) => {
  demoCodes = [...added, ...demoCodes]
}
export const voidDemoCode = (id: string) => {
  demoCodes = demoCodes.map((code) => (code.id === id ? { ...code, voided: true } : code))
}
export const demoCodeStrings = () => new Set(demoCodes.map((code) => code.code))

type Row = {
  id: string
  batchId: string
  edition: string
  campus: string
  code: string
  percent: number
  createdAt: string
  voided: boolean
  usedAt: string | null
  usedBy: string | null
  usedCamp?: DiscountCode["usedCamp"]
  batchPassword?: string | null
}

const fromRow = (row: Row): DiscountCode => ({
  ...row,
  usedCamp: row.usedCamp ?? null,
  createdAt: new Date(row.createdAt),
  usedAt: row.usedAt ? new Date(row.usedAt) : null,
})

// Kept in the browser for a minute. Making or voiding codes reads fresh, so you never see your own change late.
export async function loadCodes(fresh = false): Promise<DiscountCode[]> {
  if (!liveMode) return demoCodes
  const rows = await cachedLoad(
    "screen",
    "codes",
    async () => {
      const { data, error } = await rpcCall("discount_codes_state")
      if (error || !(data as { ok?: boolean } | null)?.ok) throw new Error("Couldn't load the codes.")
      return expectShape<{ codes: Row[] }>("Discount codes", discountCodesShape, data).codes
    },
    fresh
  )
  return rows.map(fromRow)
}

export const openEditionName = () => editions.find((edition) => edition.open)?.name ?? ""

export const chooseableCampuses = () =>
  Object.values(campusesByNetwork)
    .flat()
    .filter((name) => !isCampusDeleted(name))
    .sort((a, b) => a.localeCompare(b))

export function download(name: string, text: string) {
  const link = document.createElement("a")
  link.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }))
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export const batchCsv = (batch: Pick<Batch, "campus" | "percent" | "codes">) =>
  toCsv(
    ["Code", "Campus", "Discount", "Status", "Used by", "Used by camp"],
    batch.codes.map((code) => [showCode(code.code), code.campus, `${code.percent}%`, codeStatus(code), code.usedBy ?? "-", code.usedCamp ?? "-"])
  )

export const batchFile = (campus: string) => `camp-fearless-discount-codes-${campus.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`
