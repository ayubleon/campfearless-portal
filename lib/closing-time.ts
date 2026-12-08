// GENERATED from packages/shared/src/closing-time.ts. Do not edit this copy: change the shared file, then run `node scripts/sync-shared.mjs`.
// The time of day the registration link closes on its closing day, in Kenya time. The database holds the same rule (migration 0069): the link stays open
// through the whole minute that is set and closes from the next one. A camp nobody has set a time for closes at the end of the day, as it always did.
export const endOfDayClosingTime = "23:59"

// "17:00" or "17:00:00" from the database, or what a time field gives, as "HH:MM". Anything else is the end of the day, so a missing time never closes a camp early.
export const parseClosingTime = (value: string | null | undefined) => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)/.exec(value ?? "")
  return match ? `${match[1]}:${match[2]}` : endOfDayClosingTime
}

export const isEndOfDay = (time: string | null | undefined) => parseClosingTime(time) === endOfDayClosingTime

// "17:00" -> "5:00 PM", "00:30" -> "12:30 AM". Read the same way in the portal, on the public site and in the audit log.
export const formatClosingTime = (time: string | null | undefined) => {
  const [hours, minutes] = parseClosingTime(time).split(":").map(Number)
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`
}

// Both arguments are Kenya time as "yyyy-MM-dd HH:mm", so a plain comparison of the text is a comparison of the moments. Closed once the closing minute is over.
export const closingMoment = (day: string, time: string | null | undefined) => `${day} ${parseClosingTime(time)}`
export const hasClosed = (closesDay: string, closesTime: string | null | undefined, nowKenya: string) => nowKenya > closingMoment(closesDay, closesTime)

// " at 5:00 PM" for the countdown lines ("closes today at 5:00 PM, 30 Nov."); nothing for the end of the day, so those lines read as they always did.
export const atClosingTime = (time: string | null | undefined) => (isEndOfDay(time) ? "" : ` at ${formatClosingTime(time)}`)

// Now in Kenya as "yyyy-MM-dd HH:mm", the form hasClosed compares against. Sweden's date format happens to be exactly that.
const kenyaClock = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Africa/Nairobi",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})
export const kenyaNow = (at: Date = new Date()) => kenyaClock.format(at)
