import { toast } from "sonner"

import { ApiError, rpcCall } from "@/lib/api"
import { parseClosingTime } from "@/lib/closing-time"
import { campRecords, liveEditionDates, type CampId } from "@/lib/camp-data"
import { currentEditionIds, editions } from "@/lib/editions"
import { supabase } from "@/lib/supabase"
import { cachedLoad, setupCacheFor } from "@/lib/page-cache"
import { campusMeta, campusesByNetwork, initialNetworks, refreshAllCampuses, resetDeletedCampuses } from "@/lib/campuses"
import { campers, facilitators, facilitatorTeams, payments, type Camper, type Facilitator, type Payment } from "@/lib/records"
import { initialRoles, initialUsers, isFacilitatorTeam, removedUsers, type Role, type User } from "@/lib/staff"
import { initialWelcome } from "@/lib/welcome-content"
import { paybill } from "@/lib/paybill"
import { posterSetting } from "@/lib/poster-image"
import { setRegistrationLook } from "@/lib/registration-look"
import { campSetupShape, campusesShape, expectShape, recordsShape, staffShape } from "@/lib/answer-shapes"

// With the database connected, Camp setup lives there. This reads it once after sign-in (and again after a change) and fills the in-memory
// lists the screens already read (editions, camp records, welcome content), so Registration, the dashboard, Payments and Camp setup all
// see the same real settings.
type ServerCamp = {
  id: CampId
  name: string
  ageMin: number
  ageMax: number | null
  editionId: string | null
  campStart: string | null
  campEnd: string | null
  camperLimit: number | null
  onlineFee: number | null
  walkInFee: number | null
  opens: string | null
  closes: string | null
  closesTime?: string | null
  paused: boolean | null
  runs: boolean | null
  closedAt?: string | null
  showCountdown?: boolean | null
  spotsUsed: number | null
  lastSavedBy: string | null
  lastSavedAt: string | null
}
type ServerState = {
  ok: boolean
  message?: string
  openEditionId: string | null
  poster?: string | null // the shared poster image address, or null for the built-in poster
  paybill?: { number: string; account: string } // the paybill campers pay to (the settings table)
  registrationLook?: string // the public registration pages' look (Classic or Soft); sent since migration 0056
  editions: {
    id: string
    name: string
    open: boolean
    facilitatorFee: number
    restrictUntilCampDay?: boolean | null
    start: string | null
    end: string | null
  }[]
  camps: ServerCamp[]
  welcome: { campId: CampId; description: string; image: string | null; bring: string[]; expect: string[]; know: string[] }[]
}

// The database sends dates as yyyy-mm-dd, which are calendar days, not moments: read them as local dates.
const day = (value: string | null) => {
  if (!value) return null
  const [y, m, d] = value.split("-").map(Number)
  return new Date(y, m - 1, d)
}
const ageRange = (min: number, max: number | null) => (max === null ? `${min}+` : `${min} - ${max}`)

// What a save can have changed. Reading all four is the default (signing in, opening Reports); after a save a screen names only what it touched, so a
// small change such as a role name no longer re-reads every registration.
export type DataScope = "camp" | "staff" | "campuses" | "records"
const allScopes: DataScope[] = ["camp", "staff", "campuses", "records"]

// `owner` is the signed-in user, and `fresh` skips the one-minute browser memory (every save passes it, so a change shows at once).
export type HydrateOptions = { owner?: string; fresh?: boolean }
let cacheOwner = ""
// The setup version (migration 0030) is asked for once per hydrate and shared by the three lists. An older database without it answers null, which just
// means a list is downloaded again once the one-minute window has passed.
let setupVersionAsked: Promise<string | null> | null = null
const setupVersion = () =>
  (setupVersionAsked ??= (async () => {
    try {
      const { data, error } = await rpcCall("setup_version")
      const result = data as { ok?: boolean; version?: string } | null
      return error || !result?.ok || typeof result.version !== "string" ? null : result.version
    } catch {
      return null
    }
  })())
const load = <T>(name: string, run: () => Promise<T>, options: HydrateOptions) => {
  if (options.owner) cacheOwner = options.owner
  return cacheOwner ? cachedLoad(cacheOwner, name, run, options.fresh ?? true, { version: setupVersion, ttl: setupCacheFor }) : run()
}

// Empties every list the screens read, in place. Signing in starts from nothing, so the previous person's records can never show for the next one
// (a role that may not read records keeps empty lists), and a failed load shows an error instead of someone else's data.
function clearLoadedData() {
  for (const list of [
    campers,
    facilitators,
    payments,
    initialUsers,
    initialRoles,
    removedUsers,
    editions,
    currentEditionIds,
    initialNetworks,
    facilitatorTeams,
  ])
    (list as unknown[]).splice(0, list.length)
  for (const key of Object.keys(campusesByNetwork)) delete campusesByNetwork[key]
  loadedEditions.clear()
}

// A role that may not read a list is told "forbidden": that list stays empty and is not an error. Anything else (a dropped connection, a server error, an
// answer in the wrong shape) is a failed load.
const isForbidden = (failure: unknown) => failure instanceof ApiError && failure.reason === "forbidden"

const refreshFailedMessage = "The latest data could not be loaded, so this screen may be out of date. Reload the page to see it."

export async function hydrateFromServer(scopes: DataScope[] = allScopes, options: HydrateOptions = {}): Promise<void> {
  if (!supabase) return
  setupVersionAsked = null
  // Signing in starts over; a refresh reads again what is already here, plus the open edition.
  if (options.owner) clearLoadedData()
  // Everything that doesn't need Camp setup starts at the same moment as it. Only the records wait: they need to know which edition is open.
  const camp = scopes.includes("camp") ? hydrateCampSetup(options) : Promise.resolve()
  const lists: Promise<void>[] = []
  if (scopes.includes("staff")) lists.push(hydrateStaff(options))
  if (scopes.includes("campuses")) lists.push(hydrateCampuses(options))
  if (scopes.includes("records")) lists.push(camp.then(() => hydrateRecords([...new Set([...currentEditionIds, ...loadedEditions])])))
  const results = await Promise.allSettled([camp, ...lists])
  const failure = results.find((result): result is PromiseRejectedResult => result.status === "rejected" && !isForbidden(result.reason))
  if (!failure) return
  // Signing in must not carry on with half the data. A later refresh keeps what is already on screen, so the person is told the screen may be behind
  // (a save has already gone through by then) and the reason goes to the console.
  if (options.owner) throw failure.reason
  console.error("A refresh of the portal's data failed:", failure.reason)
  toast.error(refreshFailedMessage)
}

async function hydrateCampSetup(options: HydrateOptions): Promise<void> {
  if (!supabase) return
  const state = await load(
    "camp",
    async () => {
      const { data, error } = await rpcCall("camp_setup_state")
      if (error) throw new Error(error.message)
      const result = data as ServerState
      if (!result?.ok) throw new ApiError(result?.message ?? "Couldn't load Camp setup.")
      return expectShape<ServerState>("Camp setup", campSetupShape, result)
    },
    options
  )

  editions.splice(
    0,
    editions.length,
    ...state.editions.map((edition) => ({
      id: edition.id,
      name: edition.name,
      open: edition.open,
      facilitatorFee: edition.facilitatorFee,
      restrictUntilCampDay: edition.restrictUntilCampDay ?? false,
    }))
  )
  currentEditionIds.splice(0, currentEditionIds.length, ...editions.filter((edition) => edition.open).map((edition) => edition.id))
  for (const key of Object.keys(liveEditionDates)) delete liveEditionDates[key]
  for (const edition of state.editions) {
    const start = day(edition.start)
    const end = day(edition.end)
    liveEditionDates[edition.id] = start && end ? { start, end } : null
  }

  for (const camp of state.camps) {
    const record = campRecords.find((item) => item.id === camp.id)
    if (!record) continue
    const used = camp.spotsUsed ?? 0
    Object.assign(record, {
      editionId: camp.editionId ?? "",
      name: camp.name,
      ageMin: camp.ageMin,
      ageMax: camp.ageMax,
      ageLabel: `Age ${ageRange(camp.ageMin, camp.ageMax)}`,
      label: `${camp.id} (${ageRange(camp.ageMin, camp.ageMax)})`,
      paused: camp.paused ?? false,
      showCountdown: camp.showCountdown ?? true,
      runs: camp.runs ?? false,
      campClosed: Boolean(camp.closedAt),
      details: {
        campStart: day(camp.campStart),
        campEnd: day(camp.campEnd),
        camperLimit: camp.camperLimit ?? 0,
        onlineFee: camp.onlineFee ?? 0,
        walkInFee: camp.walkInFee ?? 0,
        opens: day(camp.opens),
        closes: day(camp.closes),
        closesTime: parseClosingTime(camp.closesTime),
      },
      lastSaved: { by: camp.lastSavedBy ?? "-", at: camp.lastSavedAt ? new Date(camp.lastSavedAt) : new Date(0) },
    })
    // The sample record works spots out from the sample counts; here the server's number replaces it.
    Object.defineProperty(record, "spotsUsed", { value: used, writable: true, configurable: true, enumerable: true })
  }

  for (const content of state.welcome) {
    const prefix = content.campId.toLowerCase()
    Object.assign(initialWelcome, {
      [`${prefix}Description`]: content.description,
      [`${prefix}Image`]: content.image ?? "",
      [`${prefix}Bring`]: content.bring.join("\n"),
      [`${prefix}Expect`]: content.expect.join("\n"),
      [`${prefix}Know`]: content.know.join("\n"),
    })
  }

  // The shared plain poster (Camper poster card) comes with the camp setup. No saved poster means the built-in one.
  posterSetting.image = typeof state.poster === "string" ? state.poster : ""
  // The paybill the Registration screen shows: from the database, never typed into the screen.
  paybill.number = state.paybill?.number ?? ""
  paybill.account = state.paybill?.account ?? ""
  // The public registration pages' look, shown in Camp setup's General settings.
  setRegistrationLook(state.registrationLook)
}

type Answer = { ok?: boolean; message?: string; reason?: string }
// Reads a database answer: a refusal throws its message, and an answer that isn't the shape the portal expects (lib/answer-shapes.ts) throws a clear error naming the field.
const answer = <T extends Answer>(data: unknown, error: { message: string } | null, name: string, shape: Parameters<typeof expectShape>[1]): T => {
  if (error) throw new Error(error.message)
  const result = data as T | null
  if (!result?.ok) throw new ApiError(result?.message ?? "Not available.", result?.reason)
  return expectShape<T>(name, shape, result)
}

// Users and roles (names and roles are needed everywhere a "registered by" or "issued by" is shown).
async function hydrateStaff(options: HydrateOptions): Promise<void> {
  const state = await load(
    "staff",
    async () => {
      const { data, error } = await rpcCall("staff_state")
      return answer<Answer & { users: (Omit<User, "status"> & { status: User["status"] | "removed" })[]; roles: Role[] }>(
        data,
        error,
        "Users and roles",
        staffShape
      )
    },
    options
  )
  initialRoles.splice(0, initialRoles.length, ...state.roles)
  facilitatorTeams.splice(0, facilitatorTeams.length, ...state.roles.filter(isFacilitatorTeam).map((role) => role.name))
  initialUsers.splice(0, initialUsers.length, ...(state.users.filter((user) => user.status !== "removed") as User[]))
  removedUsers.splice(0, removedUsers.length, ...(state.users.filter((user) => user.status === "removed") as User[]))
}

// Networks and campuses; a deleted (archived) campus stays in its network and is marked.
async function hydrateCampuses(options: HydrateOptions): Promise<void> {
  const state = await load(
    "campuses",
    async () => {
      const { data, error } = await rpcCall("campuses_state")
      return answer<
        Answer & {
          networks: { id: string; name: string }[]
          campuses: { id: string; name: string; networkId: string | null; deleted: boolean; campers: number }[]
        }
      >(data, error, "Campuses and networks", campusesShape)
    },
    options
  )
  initialNetworks.splice(0, initialNetworks.length, ...state.networks)
  for (const key of Object.keys(campusesByNetwork)) delete campusesByNetwork[key]
  for (const network of state.networks)
    campusesByNetwork[network.id] = state.campuses.filter((campus) => campus.networkId === network.id).map((campus) => campus.name)
  for (const key of Object.keys(campusMeta)) delete campusMeta[key]
  for (const campus of state.campuses) campusMeta[campus.name] = { id: campus.id, campers: campus.campers }
  refreshAllCampuses()
  resetDeletedCampuses(state.campuses.filter((campus) => campus.deleted).map((campus) => campus.name))
}

// The records of the editions asked for, for Reports and the pickers: the open edition when the portal starts, and a closed edition only when someone picks
// it in Reports. Medical notes arrive empty for roles without view-medical. `loadedEditions` remembers which editions are already here.
const loadedEditions = new Set<string>()
export const editionsLoaded = (ids: string[]) => ids.every((id) => loadedEditions.has(id))
type RecordsAnswer = Answer & {
  campers: (Omit<Camper, "waiver"> & { waiver: { issuedAt: string; issuedById: string | null; source: "Walk-in" | "In advance" } | null })[]
  facilitators: Facilitator[]
  payments: Payment[]
}
async function hydrateRecords(ids: string[]): Promise<void> {
  if (ids.length === 0) return
  let { data, error } = await rpcCall("records_for_editions", { editions: ids })
  let everything = false
  // An older database has no records_for_editions yet: read everything once, as before.
  if (error && /records_for_editions|schema cache|could not find/i.test(error.message)) {
    ;({ data, error } = await rpcCall("all_records"))
    everything = true
  }
  const state = answer<RecordsAnswer>(data, error, "Records", recordsShape)
  const replaced = (editionId: string) => everything || ids.includes(editionId)
  campers.splice(
    0,
    campers.length,
    ...campers.filter((camper) => !replaced(camper.editionId)),
    ...state.campers.map((camper) => ({ ...camper, waiver: camper.waiver ? { ...camper.waiver, issuedAt: new Date(camper.waiver.issuedAt) } : null }))
  )
  facilitators.splice(0, facilitators.length, ...facilitators.filter((facilitator) => !replaced(facilitator.editionId)), ...state.facilitators)
  payments.splice(0, payments.length, ...payments.filter((payment) => !replaced(payment.editionId)), ...state.payments)
  for (const id of everything ? editions.map((edition) => edition.id) : ids) loadedEditions.add(id)
}

// Reads the editions that are not here yet; true when something was downloaded.
export async function ensureEditionRecords(ids: string[]): Promise<boolean> {
  const missing = ids.filter((id) => !loadedEditions.has(id))
  if (missing.length === 0) return false
  await hydrateRecords(missing)
  return true
}
