// What a camper handed in with their phone, typed one item per line. The database (migration 0096) cleans the list the same way and refuses
// one over these limits; the form checks them first so the person sees why straight away.
export const maxPhoneItems = 15
export const maxPhoneItemLength = 60

export const phoneItemLines = (items: string) =>
  items
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")

export const cleanPhoneItems = (items: string) => phoneItemLines(items).join("\n")

export const phoneItemsProblem = (items: string) => {
  const lines = phoneItemLines(items)
  if (lines.length > maxPhoneItems) return `List up to ${maxPhoneItems} items.`
  if (lines.some((line) => line.length > maxPhoneItemLength)) return `Keep each item to ${maxPhoneItemLength} characters or fewer.`
  return null
}
