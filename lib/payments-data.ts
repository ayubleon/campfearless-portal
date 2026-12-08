import { currentEditionIds } from "@/lib/editions"
import { campersOfPayment, expectedForPayment, facilitatorsOfPayment, fullName, payments as paymentRecords } from "@/lib/records"
import { userName } from "@/lib/staff"
import { ApiError, expectOk, rpcCall } from "@/lib/api"
import { expectShape, paymentsOverviewShape } from "@/lib/answer-shapes"
import { liveMode } from "@/lib/supabase"
import { checkAmount, type Check } from "@/lib/payment-check"

import { formatNumber } from "@/lib/format"
import { cachedLoad, forgetCached } from "@/lib/page-cache"

export type PaymentStatus = "pending" | "verified" | "flagged"

export type Payment = {
  id: string
  code: string
  people: { name: string; age: number }[]
  kind: "Camper" | "Facilitator"
  camp: "MYF" | "MYA" | "Both"
  campus: string
  expected: number
  amount: string
  status: PaymentStatus
  registeredBy: string
  createdAt?: number // only from the server; the sample ids carry their own order
}

// With Supabase connected the rows come from the database (payments_overview); the amount and the decisions are saved through its functions.
type ServerPayment = {
  id: string
  code: string
  kind: Payment["kind"]
  people: { name: string; age: number }[] | null
  camp: Payment["camp"] | null
  campus: string | null
  expected: number
  amount: number | null
  status: PaymentStatus
  registeredBy: string
  createdAt: string
}

// The database leaves the camp empty for a code paid by a facilitator who serves both camps (payment_camp in migration 0053 cannot name one camp), so empty means Both.
const fromServer = (row: ServerPayment): Payment => ({
  id: row.id,
  code: row.code,
  kind: row.kind,
  people: row.people ?? [],
  camp: row.camp ?? "Both",
  campus: row.campus ?? "",
  expected: row.expected,
  amount: row.amount === null ? "" : String(row.amount),
  status: row.status,
  registeredBy: row.registeredBy,
  createdAt: Date.parse(row.createdAt),
})

// The list is kept in the browser for a minute (`cacheFor`), so going to another screen and back doesn't download every payment again. Anything this screen (or a
// walk-in registration) writes drops it, so you never see your own change late; only a payment made by someone else can show up a minute late.
const paymentsCache = ["screen", "payments"] as const

const forgetPayments = () => forgetCached(...paymentsCache)

export async function loadServerPayments(): Promise<Payment[]> {
  const rows = await cachedLoad(
    paymentsCache[0],
    paymentsCache[1],
    async () => {
      const { data, error } = await rpcCall("payments_overview")
      if (error) throw new Error(error.message)
      if (!Array.isArray(data)) throw new ApiError((data as { message?: string } | null)?.message ?? "You don't have access to payments.")
      return expectShape<ServerPayment[]>("Payments", paymentsOverviewShape, data)
    },
    false
  )
  return rows.map(fromServer)
}

export const saveAmount = async (id: string, amount: string) => {
  forgetPayments()
  const { data, error } = await rpcCall("set_payment_amount", { payment: id, amount: amount === "" ? null : Number(amount) })
  expectOk(data, error)
}

export const decideOnServer = async (id: string, next: PaymentStatus) => {
  forgetPayments()
  const { data, error } = await rpcCall("decide_payment", { payment: id, next })
  expectOk(data, error)
}

// The rows are the shared payment records (lib/records.ts): one M-Pesa code, the campers it covers, and what they owe.
// The camp and campus are those of the campers on the code (one campus per code); a payment made by the camper has no staff name.
export const buildPayments = (): Payment[] =>
  liveMode
    ? []
    : paymentRecords
        .filter((payment) => currentEditionIds.includes(payment.editionId))
        .flatMap((payment): Payment[] => {
          const covered = campersOfPayment(payment.id)
          const serving = facilitatorsOfPayment(payment.id)
          const first = covered[0] ?? serving[0]
          if (!first) return [] // a code with nobody on it has nothing to verify
          return [
            {
              id: payment.id,
              code: payment.code,
              kind: covered.length > 0 ? "Camper" : "Facilitator",
              people: [...covered, ...serving].map((person) => ({ name: fullName(person), age: person.age })),
              camp: first.camp,
              campus: first.campus,
              expected: expectedForPayment(payment.id),
              amount: payment.amountOnSms === null ? "" : String(payment.amountOnSms),
              status: payment.status,
              registeredBy: covered[0]?.registeredById ? userName(covered[0].registeredById!) : "Online",
            },
          ]
        })

export const checkOf = (payment: Payment): Check => checkAmount(payment.amount, payment.expected)

export const checkLabel = (check: Check) =>
  check.kind === "enter"
    ? "Enter amount"
    : check.kind === "matched"
      ? "Matched"
      : `${check.kind === "short" ? "Short" : "Over"} ${formatNumber(check.difference)}`

export const statusLabel: Record<PaymentStatus, string> = { pending: "Awaiting verification", verified: "Verified", flagged: "Flagged" }
