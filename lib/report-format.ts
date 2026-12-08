import { formatDateTime } from "@/lib/format"

export const paymentLabel = { pending: "Awaiting verification", verified: "Verified", flagged: "Flagged" } as const

export const dash = (value: string) => value || "-"

// When a registration was made: the time as dd/MM/yy, hh:mm a, "-" for an old record that has none. Sorted by time, records without one last.
export const registeredText = (iso: string) => (iso ? formatDateTime(new Date(iso)) : "-")

export const byTime = (a: string, b: string) => (a ? Date.parse(a) : Infinity) - (b ? Date.parse(b) : Infinity)
