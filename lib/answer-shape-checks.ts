// GENERATED from packages/shared/src/answer-shape-checks.ts. Do not edit this copy: change the shared file, then run `node scripts/sync-shared.mjs`.
// What the database's answers must look like. An app tells TypeScript "this answer has these fields" but TypeScript can't see inside what the
// database sends, so a migration that renames or drops a field would pass the build and then show blanks or crash on a live screen. These checks open
// the box when it arrives: a missing field or a field of the wrong kind is reported by name ("camps[0].campStart is missing") and the screen shows its
// normal "couldn't load" error instead of half-working. Only the fields the app reads are checked, and extra fields are fine, so adding a field
// never breaks anything. This file has no imports so the database tests can run it against the real functions.
export type Shape = (value: unknown, path: string) => string | null

const kind = (value: unknown) => (value === null ? "null" : Array.isArray(value) ? "a list" : typeof value)
const primitive =
  (type: "string" | "number" | "boolean", label: string): Shape =>
  (value, path) =>
    value === undefined
      ? `${path} is missing`
      : typeof value === type && (type !== "number" || Number.isFinite(value))
        ? null
        : `${path} should be ${label} but is ${kind(value)}`

export const text = primitive("string", "text")
export const num = primitive("number", "a number")
export const bool = primitive("boolean", "true or false")
// A value that may be null (but still has to be there, so a renamed field is caught).
export const nullable =
  (inner: Shape): Shape =>
  (value, path) =>
    value === null ? null : inner(value, path)
// A value the database may leave out entirely (an older database does not send it yet).
export const optional =
  (inner: Shape): Shape =>
  (value, path) =>
    value === undefined || value === null ? null : inner(value, path)
export const list =
  (item: Shape): Shape =>
  (value, path) => {
    if (!Array.isArray(value)) return value === undefined ? `${path} is missing` : `${path} should be a list but is ${kind(value)}`
    for (let index = 0; index < value.length; index++) {
      const problem = item(value[index], `${path}[${index}]`)
      if (problem) return problem
    }
    return null
  }
export const fields =
  (shape: Record<string, Shape>): Shape =>
  (value, path) => {
    if (value === undefined) return `${path} is missing`
    if (value === null || typeof value !== "object" || Array.isArray(value)) return `${path} should be an object but is ${kind(value)}`
    for (const [key, inner] of Object.entries(shape)) {
      const problem = inner((value as Record<string, unknown>)[key], path ? `${path}.${key}` : key)
      if (problem) return problem
    }
    return null
  }

// The first thing wrong with `value`, or null when it is what `shape` expects.
export const problemWith = (shape: Shape, value: unknown): string | null => shape(value, "answer")

// Throws a clear error naming the answer and the field, and logs it, when the answer isn't the expected shape. Otherwise hands the answer back.
export function expectShape<T>(name: string, shape: Shape, value: unknown): T {
  const problem = problemWith(shape, value)
  if (problem) {
    console.error(`${name} came back in a shape this app does not expect: ${problem}`)
    throw new Error(`${name} came back in a shape this app does not expect (${problem.replace(/^answer\.?/, "") || "the whole answer"}).`)
  }
  return value as T
}
