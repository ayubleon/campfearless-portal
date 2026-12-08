// How the portal's searches (the roster, the check-in box, Discounts) decide whether a person matches what was typed.
// Staff type names in any order ("Wairimu Agnes"), with stray spaces, and phone numbers the way they read them off a phone
// ("0711 599 638", "+254 711 599 638"), so a search that only looked for the exact typed text missed people who were there.

const kenyaCountryCode = "254"
const phoneLike = /^[\d\s+()-]+$/

// One form for every way a Kenyan number is written: digits only, with the country code swapped for the leading 0.
export function normalisePhone(text: string): string {
  const digits = text.replace(/\D/g, "")
  return digits.startsWith(kenyaCountryCode) ? `0${digits.slice(kenyaCountryCode.length)}` : digits
}

// Lower case, without accents ("Zoë" finds "Zoe") and with a phone keyboard's curly apostrophe read as a straight one ("O’Neil").
const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[‘’]/g, "'").toLowerCase()

// True when every word typed appears somewhere in the person's text (name, contact name, M-Pesa code), in any order, ignoring case.
// A search made only of digits and phone punctuation is read as one phone number and matched against the person's phone numbers.
export function matchesSearch(query: string, texts: string[], phones: string[]): boolean {
  const trimmed = query.trim()
  if (trimmed === "") return true
  const normalisedPhones = phones.map(normalisePhone).filter((phone) => phone !== "")
  if (phoneLike.test(trimmed)) {
    const typed = normalisePhone(trimmed)
    return typed !== "" && normalisedPhones.some((phone) => phone.includes(typed))
  }
  const haystack = fold(texts.join(" "))
  return fold(trimmed)
    .split(/\s+/)
    .every((word) => haystack.includes(word) || (/\d/.test(word) && normalisedPhones.some((phone) => phone.includes(normalisePhone(word)))))
}

// Close matches: a name typed with a slip or two ("Faith Mutsio" for Faith Mutiso, "Cheruyot" for Cheruiyot) still finds the person.
// Only names: a phone number or M-Pesa code off by a digit belongs to someone else, so those stay exact. Short names allow one wrong
// letter and longer ones two, because two wrong letters in a short name ("Ann", "Mary") already make a different name (Ian, Mark).
// Two neighbouring letters swapped count as one slip. Nothing is guessed until at least closeMatchMinLetters have been typed.
const closeMatchMinLetters = 3
const shortNameLength = 4
const slipsAllowed = (word: string) => (word.length <= shortNameLength ? 1 : 2)

// How many single-letter slips (a wrong, missing or extra letter, or two neighbours swapped) turn one word into the other.
function slipsBetween(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)))
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const differ = a[i - 1] === b[j - 1] ? 0 : 1
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + differ)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1)
    }
  }
  return rows[a.length][b.length]
}

// The fewest slips between a typed word and any word of the name. For a longer typed word the name word can also be cut to about the
// typed length, so a half-typed word with a slip ("Cheruy" for Cheruiyot) still counts; short ones aren't, or "Mar" would find Max.
function closestSlips(typed: string, nameWords: string[]): number {
  const slips = (word: string) => {
    if (word.includes(typed)) return 0
    const whole = slipsBetween(typed, word)
    if (typed.length <= shortNameLength) return whole
    return Math.min(whole, slipsBetween(typed, word.slice(0, typed.length)), slipsBetween(typed, word.slice(0, typed.length + 1)))
  }
  return Math.min(...nameWords.map(slips))
}

// How far a name is from what was typed, counted in slips, or null when it isn't close. Every typed word must be close to a word of the
// name; the total ranks the closest names first. A search with digits in it is never guessed at.
export function closeMatchSlips(query: string, names: string[]): number | null {
  const typedWords = fold(query.trim()).split(/\s+/).filter(Boolean)
  if (typedWords.length === 0 || /\d/.test(query) || typedWords.join("").length < closeMatchMinLetters) return null
  const nameWords = fold(names.join(" "))
    .split(/[\s-]+/)
    .filter(Boolean)
  if (nameWords.length === 0) return null
  let total = 0
  for (const typed of typedWords) {
    const slips = closestSlips(typed, nameWords)
    const allowed = typed.length < closeMatchMinLetters ? 0 : slipsAllowed(typed)
    if (slips > allowed) return null
    total += slips
  }
  return total
}

// The people a search finds. Close matches are only offered when nothing matches exactly, closest first: when the name typed is there,
// its one-letter neighbours ("Mark" for "Mary") would only crowd the list.
export function searchWithCloseMatches<T>(items: T[], query: string, exact: (item: T) => boolean, names: (item: T) => string[]) {
  const found = items.filter(exact)
  if (found.length > 0 || query.trim() === "") return { found, close: [] as T[] }
  const close = items
    .map((item) => ({ item, slips: closeMatchSlips(query, names(item)) }))
    .filter((entry): entry is { item: T; slips: number } => entry.slips !== null)
    .sort((a, b) => a.slips - b.slips)
    .map(({ item }) => item)
  return { found, close }
}
