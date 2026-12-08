import { portalStyles, type PortalStyle } from "@/lib/portal-style"

// The public registration pages' look (Classic or Soft, a deliberately narrower choice than the portal's own three-way Appearance
// switcher), one setting for the whole site, kept in the database since migration 0056. Unlike the portal's own Appearance (per
// person, in localStorage), this is set once by a Super admin and read by every visitor; lib/hydrate.ts replaces it once the database
// is connected.
// Compact was dropped from the registration pages on 15 Nov 2026 so a Super admin has less to weigh; the portal switcher still offers it.
const droppedStyleId = "mira"
export type RegistrationLook = Exclude<PortalStyle, typeof droppedStyleId>
export const registrationLookOptions = portalStyles.filter(
  (style): style is (typeof portalStyles)[number] & { id: RegistrationLook } => style.id !== droppedStyleId
)

// The database's own default too (migration 0056), so this matches a fresh project before anything is saved.
export const defaultRegistrationLook: RegistrationLook = "soft"
export const registrationLookSetting: { look: RegistrationLook } = { look: defaultRegistrationLook }
const isRegistrationLook = (value: unknown): value is RegistrationLook => registrationLookOptions.some((style) => style.id === value)
export const parseRegistrationLook = (value: unknown): RegistrationLook => (isRegistrationLook(value) ? value : defaultRegistrationLook)
export const setRegistrationLook = (look: unknown) => {
  registrationLookSetting.look = parseRegistrationLook(look)
}
