// Every database function the portal calls, with its argument names and types, written once. A call goes through `rpcCall` or `rpcOk`
// (lib/api.ts), so a misspelt function, a wrong argument name or the wrong kind of value is a build error instead of a failure at
// runtime. `tests/rpc-schema.test.ts` in the welcome project checks this list against the real schema (every migration), so a
// migration that renames a function or an argument breaks the tests too, before anything is deployed.
//
// Each entry is `name: { argument: type }`. The type says the database type (checked against the schema) and the TypeScript type.
// Add a function here when the portal starts calling it; a function the portal never calls does not need an entry.
import type { SupabaseClient } from "@supabase/supabase-js"

import {
  boolean,
  dateOrNull,
  integer,
  integerOrNull,
  json,
  jsons,
  optional,
  text,
  textOrNull,
  texts,
  uuid,
  uuidOrNull,
  uuids,
  type ArgListOf,
} from "@/lib/rpc-types"

export const rpcSpec = {
  // Reading the state
  setup_version: {},
  camp_setup_state: {},
  staff_state: {},
  campuses_state: {},
  discount_codes_state: {},
  payments_overview: {},
  roster_records: {},
  roster_version: {},
  all_records: {},
  waived_campers: {},
  audit_entries: {},
  last_backup: {},
  my_profile: {},
  // The complete backup: the table names in loading order, then every row of one table
  backup_tables: {},
  backup_table: { name: text },
  // One page of the audit log, searched, filtered and sorted in the database (every argument is optional)
  audit_entries_page: {
    p_search: optional<string>("text"),
    p_camp: optional<string>("text"),
    p_area: optional<string>("text"),
    p_edition: optional<string>("uuid"),
    p_from: optional<string>("timestamp with time zone"),
    p_to: optional<string>("timestamp with time zone"),
    p_sort: optional<string>("text"),
    p_dir: optional<string>("text"),
    p_size: optional<number>("integer"),
    p_offset: optional<number>("integer"),
  },
  records_for_editions: { editions: uuids },
  has_permission: { permission: text },
  // Registration and the roster
  submit_walk_in_registration: { input: json },
  edit_attendee: {
    attendee: uuid,
    first: text,
    last: text,
    age: integer,
    gender: text,
    phone: text,
    baptised: boolean,
    medical: optional<string>("text"),
  },
  edit_attendee_contact: { attendee: uuid, first: text, last: text, phone: text, relationship: text },
  cancel_registration: { attendee: uuid },
  move_camper_to_facilitator: { camper: uuid, team: text, serving: text, campus: text },
  change_facilitator_team: { facilitator: uuid, team: text, serving: text },
  // phone_items: what each camper in phone_ids handed in with the phone, one item per line, by registration id
  check_in: { ids: uuids, phone_ids: optional<string[]>("uuid[]"), phone_items: optional<Record<string, string>>("jsonb") },
  set_phone_taken: { reg: uuid, taken: boolean },
  set_phone_items: { reg: uuid, items: text },
  undo_check_in: { reg: uuid },
  undo_check_out: { attendee: uuid },
  exit_permit: { attendee: uuid },
  // Payments
  set_payment_amount: { payment: uuid, amount: integerOrNull },
  decide_payment: { payment: uuid, next: text },
  // Discount codes
  create_discount_codes: { campus: uuidOrNull, quantity: integer, percent: integer },
  create_facilitator_discount_codes: { quantity: integer, percent: integer },
  void_discount_code: { code_id: uuid },
  // Camp setup and editions
  create_edition: { name: text },
  rename_edition: { edition: uuid, name: text },
  close_edition: { edition: uuid },
  reopen_edition: { edition: uuid },
  delete_edition: { edition: uuid },
  save_camp_settings: {
    camp: text,
    camp_start: dateOrNull,
    camp_end: dateOrNull,
    camper_limit: integer,
    online_fee: integer,
    walk_in_fee: integer,
    opens: dateOrNull,
    closes: dateOrNull,
    closes_time: optional<string>("time without time zone"),
  },
  save_welcome_content: { camp: text, description: text, image: textOrNull, bring: texts, expect: texts, know: texts },
  save_poster_image: { image: textOrNull },
  save_facilitator_fee: { fee: integer },
  save_registration_look: { look: text },
  set_camp_paused: { camp: text, paused: boolean },
  set_camp_countdown: { camp: text, visible: boolean },
  set_camp_day_restriction: { restricted: boolean },
  set_camp_runs: { camp: text, runs: boolean },
  close_camp: { camp: text },
  reopen_camp: { camp: text },
  // Campuses and networks
  add_network: { name: text },
  rename_network: { network: uuid, name: text },
  delete_network: { network: uuid },
  add_campus: { name: text, network: uuid },
  rename_campus: { campus: uuid, name: text },
  delete_campus: { campus: uuid },
  move_campus: { campus: uuid, network: uuid },
  // Users and roles
  save_role: { role_id: uuidOrNull, name: text, description: text, can_sign_in: boolean, permissions: texts },
  set_role_team: { role_id: uuid, is_team: boolean },
  delete_role: { role_id: uuid },
  set_staff_role: { staff_id: uuid, role: uuid },
  set_staff_access: { staff_id: uuid, access: text },
  set_staff_status: { staff_id: uuid, status: text },
  remove_staff: { staff_id: uuid },
  // Tribes (the coloured groups campers are placed in)
  tribes_state: {},
  copy_tribes: { camp: text },
  plan_tribes: { camp: text, apply: boolean },
  move_to_tribe: { attendee: uuid, tribe: uuid },
  remove_tribe: { tribe: uuid, apply: boolean },
  undo_tribe_removal: { removal: uuid },
  dismiss_tribe_removal: { removal: uuid },
  save_tribes: { camp: text, tribes: jsons, spread_campuses: boolean, spread_siblings: boolean },
  // The signed-in person
  update_my_profile: { first: text, last: text, phone: text },
  activate_my_account: { first: text, last: text, phone: text },
  set_my_photo: { path: textOrNull },
  note_password_changed: {},
  my_sessions: {},
  note_signed_out_other_devices: { devices: integer },
  note_session_place: { city: text, country: text },
  log_event: { action: text, area: text, summary: optional<string>("text") },
} as const

type Spec = typeof rpcSpec
export type RpcName = keyof Spec
// A function with nothing to pass is called without an argument list.
export type RpcArgList<F extends RpcName> = ArgListOf<Spec[F]>

// The same checked call for the portal's own server routes, which bring their own client (the caller's sign-in, plus the site key header).
// Screens use rpcCall and rpcOk in lib/api.ts instead.
export const rpcWith = <F extends RpcName>(client: SupabaseClient, fn: F, ...[args]: RpcArgList<F>) => client.rpc(fn, args ?? {})
