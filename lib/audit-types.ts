// The shapes of an audit log entry, shared by the Audit log screen and the demo entries.
export type Area = "users" | "roles" | "camp-setup" | "campuses" | "campers" | "waivers-payments" | "sensitive" | "sign-in"
export type Change = { label: string; from: string; to: string }
export type Entry = {
  id: string
  at: Date
  user: string
  removed?: boolean
  action: string
  area: Area
  camp: "MYF" | "MYA" | null
  edition?: string
  subject: string
  summary?: string
  changes?: Change[]
}
