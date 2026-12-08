"use client"

import * as React from "react"
import { TriangleAlert } from "lucide-react"

import { paymentBoxNotice } from "@/lib/manual-payment-code"

// The small notice under the walk-in desk's M-Pesa box (lib/manual-payment-code.ts). Part of the typed M-Pesa code: it goes when STK push replaces the typed code.
export function ManualCodeNotice({ notice }: { notice: string | null }) {
  if (!notice) return null
  return (
    <span
      role="status"
      className="flex items-start gap-2.5 rounded-2xl border border-warning/30 bg-warning/10 px-3.5 py-3 text-sm font-normal leading-snug text-warning"
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{notice}</span>
    </span>
  )
}

// Keeps track of whether the person has moved on from the M-Pesa box, so the notice can wait until they have. Spread `boxEvents` onto the box.
export function usePaymentBoxNotice(code: string, formHasDiscountBox: boolean) {
  const [leftTheBox, setLeftTheBox] = React.useState(false)
  return {
    notice: paymentBoxNotice(code, leftTheBox, formHasDiscountBox),
    boxEvents: { onFocus: () => setLeftTheBox(false), onBlur: () => setLeftTheBox(true) },
  }
}
