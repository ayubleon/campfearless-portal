// What the portal's big database answers must look like (the checking pieces themselves are shared with the public site: lib/answer-shape-checks.ts).
// A relative import, so the database tests can load this file on its own and run it against the real functions.
import { bool, fields, list, nullable, num, optional, text } from "./answer-shape-checks"

export { expectShape, problemWith } from "./answer-shape-checks"
export type { Shape } from "./answer-shape-checks"
export { bool, fields, list, nullable, optional, text, num } from "./answer-shape-checks"

const contact = fields({ firstName: text, lastName: text, phone: text, relationship: text })
const waiver = nullable(fields({ issuedAt: text, issuedById: nullable(text), source: text }))

export const camper = fields({
  id: text,
  editionId: text,
  camp: text,
  firstName: text,
  lastName: text,
  age: num,
  gender: text,
  phone: text,
  baptised: bool,
  fromMavuno: bool,
  campus: text,
  church: text,
  medical: text,
  contact,
  channel: text,
  registeredById: nullable(text),
  paymentId: nullable(text),
  waiver,
  status: text,
  tribeId: optional(text),
  tribe: optional(text),
  tribeColour: optional(text),
  phoneTaken: optional(bool),
  phoneItems: optional(text),
})
export const facilitator = fields({
  id: text,
  editionId: text,
  firstName: text,
  lastName: text,
  age: num,
  gender: text,
  phone: text,
  team: text,
  camp: text,
  campus: text,
  contact,
  status: text,
  medical: text,
  feeWaived: bool,
  paymentId: nullable(text),
  carriedFee: optional(nullable(num)),
})
export const payment = fields({ id: text, editionId: text, code: text, amountOnSms: nullable(num), status: text })

// camp_setup_state: editions, each camp's settings, the welcome content and the shared poster.
export const campSetupShape = fields({
  ok: bool,
  openEditionId: nullable(text),
  poster: optional(text),
  paybill: optional(fields({ number: text, account: text })),
  registrationLook: optional(text),
  editions: list(
    fields({ id: text, name: text, open: bool, facilitatorFee: num, restrictUntilCampDay: optional(bool), start: nullable(text), end: nullable(text) })
  ),
  camps: list(
    fields({
      id: text,
      name: text,
      ageMin: num,
      ageMax: nullable(num),
      editionId: nullable(text),
      campStart: nullable(text),
      campEnd: nullable(text),
      camperLimit: nullable(num),
      onlineFee: nullable(num),
      walkInFee: nullable(num),
      opens: nullable(text),
      closes: nullable(text),
      closesTime: optional(text),
      paused: nullable(bool),
      runs: nullable(bool),
      closedAt: optional(nullable(text)),
      showCountdown: optional(bool),
      spotsUsed: nullable(num),
      lastSavedBy: nullable(text),
      lastSavedAt: nullable(text),
    })
  ),
  welcome: list(fields({ campId: text, description: text, image: nullable(text), bring: list(text), expect: list(text), know: list(text) })),
})

// staff_state: users and roles.
export const staffShape = fields({
  ok: bool,
  users: list(fields({ id: text, name: text, email: text, roleId: text, access: text, status: text })),
  roles: list(
    fields({ id: text, name: text, description: text, canSignIn: bool, locked: optional(bool), facilitatorTeam: optional(bool), permissions: list(text) })
  ),
})

// campuses_state: networks and campuses.
export const campusesShape = fields({
  ok: bool,
  networks: list(fields({ id: text, name: text })),
  campuses: list(fields({ id: text, name: text, networkId: nullable(text), deleted: bool, campers: num })),
})

// roster_records: the open edition's campers and facilitators (the dashboard).
export const rosterShape = fields({ ok: bool, editionId: nullable(text), editionName: nullable(text), campers: list(camper), facilitators: list(facilitator) })

// records_for_editions and all_records: the same people, plus payments (Reports, Payments).
export const recordsShape = fields({ ok: bool, campers: list(camper), facilitators: list(facilitator), payments: list(payment) })

// my_profile: who is signed in and what they may do. `photoPath` is null for someone with no photo; `passwordChangedAt` is null until they change it.
export const profileShape = fields({
  id: text,
  firstName: text,
  lastName: text,
  email: text,
  phone: text,
  role: text,
  roleId: text,
  campAccess: text,
  photoPath: nullable(text),
  // Optional so sign-in keeps working if this code goes live before migration 0095.
  passwordChangedAt: optional(nullable(text)),
  permissions: list(text),
})

// payments_overview: one row per M-Pesa code (a list, not an object, when it works). A code with no registrations left has no campus and no people.
export const paymentsOverviewShape = list(
  fields({
    id: text,
    code: text,
    kind: text,
    people: nullable(list(fields({ name: text, age: num }))),
    camp: nullable(text),
    campus: nullable(text),
    expected: num,
    amount: nullable(num),
    status: text,
    registeredBy: text,
    createdAt: text,
  })
)

// audit_entries_page: one page of the audit log. `total` is every entry that matches the search, not only this page.
export const auditPageShape = fields({
  ok: bool,
  total: num,
  entries: list(
    fields({
      id: text,
      at: text,
      user: text,
      removed: bool,
      action: text,
      area: text,
      camp: nullable(text),
      edition: nullable(text),
      subject: text,
      summary: nullable(text),
      changes: list(fields({ label: text, from: optional(text), to: optional(text) })),
    })
  ),
})

// discount_codes_state: every code of the open edition, and who used it.
export const discountCodesShape = fields({
  ok: bool,
  codes: list(
    fields({
      id: text,
      batchId: text,
      edition: text,
      campus: text,
      code: text,
      percent: num,
      createdAt: text,
      voided: bool,
      usedAt: nullable(text),
      usedBy: nullable(text),
      usedCamp: optional(nullable(text)),
      batchPassword: optional(nullable(text)),
    })
  ),
})

// waived_campers: campers registered with a discount code. `code` is null for someone who may not see the codes.
export const discountedCampersShape = fields({
  ok: bool,
  campers: list(
    fields({ id: text, name: text, age: num, gender: text, camp: text, campus: text, percent: num, code: nullable(text), registeredAt: text, arrived: bool })
  ),
})

// last_backup: when and by whom the last backup was downloaded; `at` is empty when there has been none.
export const lastBackupShape = fields({ ok: bool, at: optional(text), by: optional(text), summary: optional(text) })

// my_sessions: the devices the signed-in person is signed in on, most recently active first. `userAgent` and `ip` are empty when Supabase has none;
// `city` and `country` are empty until the portal has noted where the sign-in was used from (0094).
export const mySessionsShape = fields({
  ok: bool,
  sessions: list(fields({ id: text, userAgent: text, ip: text, city: text, country: text, signedInAt: text, lastActiveAt: text, current: bool })),
})

// submit_walk_in_registration: registered (`ids`), or refused with a reason; a duplicate or a possible duplicate comes with the people it matches.
export const walkInReplyShape = fields({
  ok: bool,
  reason: optional(text),
  message: optional(text),
  ids: optional(list(text)),
  matches: optional(list(fields({ kind: text, who: text, role: text, reason: text }))),
})

// tribes_state and plan_tribes: how each tribe of a camp stands. `campuses` (campers per campus) is read by name, so it is not checked field by field.
const tribeStanding = fields({ id: text, name: text, colour: text, girls: num, boys: num, arrived: num, younger: num, older: num })
const tribeCounts = { tribes: list(tribeStanding), ageSplit: nullable(num), unassignedGirls: num, unassignedBoys: num }
export const tribesStateShape = fields({
  ok: bool,
  editionId: nullable(text),
  camps: list(
    fields({
      camp: text,
      spreadCampuses: bool,
      spreadSiblings: bool,
      canCopy: bool,
      ...tribeCounts,
      removals: list(
        fields({ id: text, removed: text, removedColour: text, moved: num, swaps: list(fields({ camper: text, toTribe: text, toColour: text })) })
      ),
    })
  ),
})
export const tribePlanShape = fields({ ok: bool, applied: bool, moved: num, placed: num, ...tribeCounts })
// remove_tribe: the tribe taken away and where each of its campers went.
export const tribeRemovalShape = fields({
  ok: bool,
  applied: bool,
  removalId: nullable(text),
  removed: text,
  removedColour: text,
  arrivedCount: num,
  ...tribeCounts,
  moved: list(fields({ attendeeId: text, name: text, arrived: bool, toTribeId: text, toTribe: text, toColour: text })),
})
// undo_tribe_removal: how many campers went back to the tribe, how many of those had already arrived (they get their old tag back), and how many stayed.
export const tribeUndoShape = fields({ ok: bool, restored: num, restoredArrived: num, notRestored: num })
