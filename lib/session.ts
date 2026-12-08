// The signed-in user and what their role may do. A placeholder until real sign-in exists: the user is one of the sample staff in
// lib/staff.ts (John Doe, a Super admin, until someone logs in as another). Every screen reads who is signed in from here, and
// asks `can("verify-payments")` before it shows something a role may not use. The real server must enforce the same permissions.
import { liveMode } from "@/lib/supabase"
import { initialRoles, initialUsers, isSuperAdminRole, type CampAccess } from "@/lib/staff"

export const defaultUserId = "u1"

// The camp(s) a user may see and act on, in the form the database uses. "Both" is also what a Super admin always has (migration 0011).
export type CampAccessValue = "both" | "myf" | "mya"
const campAccessOf = (access: CampAccess): CampAccessValue => (access === "MYF only" ? "myf" : access === "MYA only" ? "mya" : "both")

type SessionUser = {
  id: string
  firstName: string
  lastName: string
  name: string
  email: string
  role: string
  roleId: string
  phone: string
  campAccess: CampAccessValue
  // When this person last changed their password (an ISO date), null when unknown. Only they see it, on Account.
  passwordChangedAt: string | null
}

// Demo mode has no real passwords, so everyone shows this fixed date.
const demoPasswordChangedAt = "2026-11-20T09:00:00Z"

const toSessionUser = (id: string): SessionUser => {
  const user = initialUsers.find((item) => item.id === id) ?? initialUsers[0]
  // With the database connected there are no sample staff: nobody is signed in until the profile loads (applyLiveSession fills this in).
  if (!user) return { id: "", firstName: "", lastName: "", name: "", email: "", role: "", roleId: "", phone: "", campAccess: "both", passwordChangedAt: null }
  const [firstName, ...rest] = user.name.split(" ")
  return {
    id: user.id,
    firstName,
    lastName: rest.join(" "),
    name: user.name,
    email: user.email,
    role: initialRoles.find((role) => role.id === user.roleId)?.name ?? "",
    roleId: user.roleId,
    phone: "0712345678",
    campAccess: campAccessOf(user.access),
    passwordChangedAt: demoPasswordChangedAt,
  }
}

// Changed in place when someone signs in, so code that reads `currentUser.name` always sees the current person.
export const currentUser: SessionUser = toSessionUser(defaultUserId)

export function applySession(userId: string) {
  Object.assign(currentUser, toSessionUser(userId))
}

export const hasPermissionIn = (roles: { id: string; permissions: string[] }[], roleId: string, permission: string) =>
  roles.find((role) => role.id === roleId)?.permissions.includes(permission) ?? false
const hasPermission = (roleId: string, permission: string) => hasPermissionIn(initialRoles, roleId, permission)
// With Supabase connected, the permissions come from the signed-in person's role in the database (nobody holds any until the profile loads).
// Without it they come from the sample roles above.
export type LiveProfile = {
  id: string
  firstName: string
  lastName: string
  email: string
  phone: string
  role: string
  roleId: string
  permissions: string[]
  campAccess: CampAccessValue
  photoPath?: string | null
  passwordChangedAt?: string | null
}
let livePermissions: string[] | null = liveMode ? [] : null

export function applyLiveSession(profile: LiveProfile | null) {
  if (!profile) {
    livePermissions = []
    Object.assign(currentUser, {
      id: "",
      firstName: "",
      lastName: "",
      name: "",
      email: "",
      role: "",
      roleId: "",
      phone: "",
      campAccess: "both",
      passwordChangedAt: null,
    })
    return
  }
  livePermissions = profile.permissions
  Object.assign(currentUser, {
    id: profile.id,
    firstName: profile.firstName,
    lastName: profile.lastName,
    name: `${profile.firstName} ${profile.lastName}`.trim(),
    email: profile.email,
    role: profile.role,
    roleId: profile.roleId,
    phone: profile.phone,
    campAccess: profile.campAccess,
    passwordChangedAt: profile.passwordChangedAt ?? null,
  })
}

export const can = (permission: string) => (livePermissions ? livePermissions.includes(permission) : hasPermission(currentUser.roleId, permission))
// Whether the signed-in person may see and act on this camp (the server enforces the same rule; this is only for the screens).
export const canSeeCamp = (camp: "MYF" | "MYA") => currentUser.campAccess === "both" || currentUser.campAccess === camp.toLowerCase()
// A Super admin isn't held to the camp-day restriction (migration 0054); this is only for the screens, the server decides it for real.
export const isSuperAdmin = () => isSuperAdminRole(currentUser.roleId)

// Sample staff who can sign in (active users whose role can sign in), for the login screen and the "View as" menu.
export const signInUsers = initialUsers.filter((user) => user.status === "active" && initialRoles.find((role) => role.id === user.roleId)?.canSignIn)
