import { type EditDraft } from "@/components/people/edit-camper-dialog"
import { type ContactDraft } from "@/components/people/edit-contact-fields"
import { hydrateFromServer } from "@/lib/hydrate"
import { liveMode } from "@/lib/supabase"
import { toast } from "sonner"

// Editing from a report: the same Edit camper details form as the dashboard. Only people of the open edition can be edited (closed editions are
// read-only), and it needs the same permission as the dashboard's Edit (`register`). Once saved, the report reads the records again.
// `team` is there only on a facilitator, whose `camp` is the camps they serve ("Both" included).
type EditablePerson = {
  id: string
  firstName: string
  lastName: string
  age: number
  gender: "Male" | "Female"
  phone: string
  baptised?: boolean
  medical: string
  contact: ContactDraft
  team?: string
  camp: string
}

export const draftOf = (record: EditablePerson): EditDraft => ({
  id: record.id,
  firstName: record.firstName,
  lastName: record.lastName,
  age: String(record.age),
  gender: record.gender,
  phone: record.phone,
  baptized: record.baptised ? "Yes" : "No",
  medical: record.medical !== "",
  medicalDetails: record.medical,
  contact: { ...record.contact },
  team: record.team ?? "",
  serving: record.team === undefined ? "" : record.camp,
})

// With the database connected the records are fetched again; in the demo the sample record is changed in place.
export async function applyEdit(list: (EditablePerson & { editionId: string })[], saved: EditDraft) {
  if (liveMode) {
    try {
      await hydrateFromServer()
    } catch {
      toast.error("Failed to refresh the records. Something went wrong on our end. Please try again.")
    }
    return
  }
  const record = list.find((item) => item.id === saved.id)
  if (!record) return
  record.firstName = saved.firstName.trim()
  record.lastName = saved.lastName.trim()
  record.age = Number(saved.age)
  record.gender = saved.gender as "Male" | "Female"
  record.phone = saved.phone.trim()
  if ("baptised" in record) record.baptised = saved.baptized === "Yes"
  record.medical = saved.medical ? saved.medicalDetails.trim() : ""
  record.contact = {
    firstName: saved.contact.firstName.trim(),
    lastName: saved.contact.lastName.trim(),
    phone: saved.contact.phone.trim(),
    relationship: saved.contact.relationship,
  }
}
