// GENERATED from packages/shared/src/mpesa-code.ts. Do not edit this copy: change the shared file, then run `node scripts/sync-shared.mjs`.
// Spots an M-Pesa transaction code that looks invented, so staff can check those payments against the paybill statement first.
// This is a hint, never a block: a rule can wrongly doubt a real code, so registration is not refused and a flagged code may still be genuine.
// Only the paybill statement proves a code is real. The rules look at the shape of the code, not at Safaricom's prefixes (those change over time).

const keyboardRows = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM", "1234567890"]
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
const reverse = (text: string) => [...text].reverse().join("")
const testWords = ["TEST", "FAKE", "NONE", "NULL", "DEMO", "MPESA"]

// Five or more characters in a row that follow the keyboard (QWERTY, ASDFG) or the alphabet (ABCDE), forwards or backwards.
function hasRun(code: string): boolean {
  return [...keyboardRows, alphabet].some((row) => {
    for (const source of [row, reverse(row)]) {
      for (let start = 0; start + 5 <= source.length; start++) if (code.includes(source.slice(start, start + 5))) return true
    }
    return false
  })
}

// The number of positions where two codes of the same length differ. One different character is a tweaked or retyped code; two or more is a different code.
const differences = (a: string, b: string) => (a.length === b.length ? [...a].filter((char, index) => char !== b[index]).length : Infinity)

// Why a code looks unusual, as short sentences; an empty list means nothing stood out. `others` are the other codes on file, to spot a code that is
// almost the same as another (a retyped or tweaked invention).
export function codeConcerns(code: string, others: string[] = []): string[] {
  const value = code.trim().toUpperCase()
  if (value === "") return []
  const reasons: string[] = []
  // Waiver codes are refused in the M-Pesa box, so one that still gets through only looks like a waiver code (CAMPMBSA21, CAMPFEARLESS).
  if (value.startsWith("CAMP")) reasons.push("Looks like a discount code, not an M-Pesa code")
  if (hasRun(value)) reasons.push("Letters or numbers in a row, like a keyboard row or the alphabet")
  if (/(.)\1{3,}/.test(value) || new Set(value).size <= 4) reasons.push("The same character repeated")
  if (/^\d+$/.test(value)) reasons.push("Only numbers")
  else if (/^[A-Z]+$/.test(value)) reasons.push("No numbers at all")
  if (/^\d{5,}[A-Z]+$/.test(value) || /^[A-Z]+\d{5,}$/.test(value)) reasons.push("Numbers then letters in blocks, not mixed through")
  if (/^(0[1-9]|[12]\d|3[01])(0[1-9]|1[0-2])\d{2}/.test(value)) reasons.push("Starts like a date")
  else if (/^\d/.test(value)) reasons.push("Starts with a number (real codes usually start with a letter)")
  if (testWords.some((word) => value.includes(word))) reasons.push("Contains a word like test or fake")
  const near = others.map((other) => other.trim().toUpperCase()).find((other) => other !== value && differences(value, other) <= 1)
  if (near) reasons.push(`Almost the same as ${near}`)
  return reasons
}
