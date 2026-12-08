// GENERATED from packages/shared/src/rpc-types.ts. Do not edit this copy: change the shared file, then run `node scripts/sync-shared.mjs`.
// The pieces the typed lists of database functions (lib/rpc.ts in each app) are built from. A column says the database type, which the
// schema test checks, and the TypeScript type, which the compiler checks.
export type Col<T, Optional extends boolean = false> = { readonly sql: string; readonly optional: Optional; readonly _type?: T }
export const col = <T>(sql: string): Col<T> => ({ sql, optional: false })
export const optional = <T>(sql: string): Col<T | null, true> => ({ sql, optional: true })

export const uuid = col<string>("uuid")
export const uuidOrNull = col<string | null>("uuid")
export const uuids = col<string[]>("uuid[]")
export const text = col<string>("text")
export const textOrNull = col<string | null>("text")
export const texts = col<string[]>("text[]")
export const integer = col<number>("integer")
export const integerOrNull = col<number | null>("integer")
export const boolean = col<boolean>("boolean")
export const dateOrNull = col<string | null>("date")
export const json = col<Record<string, unknown>>("jsonb")
export const jsons = col<Record<string, unknown>[]>("jsonb") // a list of objects sent as one jsonb value

// What a list of functions makes of itself: each function's argument object (optional where the database has a default) and the argument
// list a call takes (none when nothing is required).
type Value<C> = C extends Col<infer T, boolean> ? T : never
export type ArgsOf<S extends Record<string, Col<unknown, boolean>>> = { [K in keyof S as S[K] extends Col<unknown, true> ? never : K]: Value<S[K]> } & {
  [K in keyof S as S[K] extends Col<unknown, true> ? K : never]?: Value<S[K]>
}
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- {} is the point: it asks whether every argument is optional
export type ArgListOf<S extends Record<string, Col<unknown, boolean>>> = {} extends ArgsOf<S> ? [args?: ArgsOf<S>] : [args: ArgsOf<S>]
