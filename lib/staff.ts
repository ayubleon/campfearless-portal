// Staff data: the roles, what each role may do, and the people who sign in. The backend will serve these; Users and roles
// edits them, and every record that says "registered by" or "issued by" points at a user id from here (never a typed name).
import { liveMode } from "@/lib/supabase"

export type CampAccess = "Both" | "MYF only" | "MYA only"
export type UserStatus = "active" | "inactive" | "pending"
export type User = { id: string; name: string; email: string; roleId: string; access: CampAccess; status: UserStatus }
export type Role = { id: string; name: string; description: string; canSignIn: boolean; facilitatorTeam?: boolean; locked?: boolean; permissions: string[] }

// A role shows in the facilitator team list when it can't sign in (that is all such a role is for), or when it can sign in and is switched on for it
// (office roles like Finance are not). The locked Super admin role never shows.
// The locked Super admin role stays first in every list of roles, whatever the sorting.
export const lockedFirst = (list: Role[]) => [...list.filter((role) => role.locked), ...list.filter((role) => !role.locked)]
// The order roles are listed in: roles that can sign in first, then the others, and inside each group the role with the most permissions first.
// Roles that tie keep the order they already have (the sort is stable).
export const byAccessThenPermissions = (a: Role, b: Role) => Number(b.canSignIn) - Number(a.canSignIn) || b.permissions.length - a.permissions.length
export const isFacilitatorTeam = (role: Role) => !role.locked && (!role.canSignIn || Boolean(role.facilitatorTeam))

export const permissionGroups = [
  {
    label: "Campers",
    permissions: [
      { id: "register", label: "Register campers" },
      { id: "edit-campers", label: "Edit camper details" },
      { id: "cancel-registrations", label: "Cancel registrations" },
      { id: "check-in", label: "Check in campers" },
      { id: "check-out", label: "Check out campers" },
    ],
  },
  {
    label: "Discounts and payments",
    permissions: [
      { id: "issue-discounts", label: "Issue discounts", sensitive: true },
      { id: "verify-payments", label: "Verify payments" },
    ],
  },
  {
    label: "Records",
    permissions: [
      { id: "view-records", label: "View records" },
      { id: "print-records", label: "Print records", sensitive: true },
      { id: "export-records", label: "Export records", sensitive: true },
      { id: "view-medical", label: "View medical details", sensitive: true },
    ],
  },
  {
    label: "Administration",
    permissions: [
      { id: "edit-camp-setup", label: "Edit camp setup" },
      { id: "manage-campuses", label: "Manage networks and campuses" },
      { id: "manage-users", label: "Manage users" },
      { id: "view-audit-log", label: "View audit log", sensitive: true },
      { id: "download-backup", label: "Download local backup", sensitive: true },
      { id: "manage-discount-codes", label: "Manage discount codes", sensitive: true },
      { id: "manage-tribes", label: "Manage tribes" },
    ],
  },
]
export const permissions: { id: string; label: string; sensitive?: boolean }[] = permissionGroups.flatMap((group) => group.permissions)
const allPermissions = permissions.map((permission) => permission.id)
export const campAccessOptions: CampAccess[] = ["Both", "MYF only", "MYA only"]

// The made-up roles and people are for the demo and the tests only: the live portal starts empty and takes the real ones from the database.
export const initialRoles: Role[] = liveMode
  ? []
  : [
      {
        id: "super-admin",
        name: "Super admin",
        description: "Full access. Creates roles and manages everything.",
        canSignIn: true,
        locked: true,
        permissions: allPermissions,
      },
      {
        id: "lead-registrar",
        name: "Lead registrar",
        description: "Leads the registration desk.",
        canSignIn: true,
        permissions: [
          "register",
          "edit-campers",
          "cancel-registrations",
          "check-in",
          "check-out",
          "verify-payments",
          "view-records",
          "print-records",
          "export-records",
          "manage-tribes",
        ],
      },
      {
        id: "registrar",
        name: "Registrar",
        description: "Registers walk-ins and checks campers in.",
        canSignIn: true,
        permissions: ["register", "check-in", "view-records"],
      },
      { id: "kitchen-crew", name: "Kitchen crew", description: "Facilitator team in the kitchen.", canSignIn: false, permissions: [] },
      { id: "security", name: "Security", description: "Facilitator team for the gate and safety.", canSignIn: false, permissions: [] },
      { id: "media-team", name: "Media team", description: "", canSignIn: false, permissions: [] },
      { id: "worship-team", name: "Worship team", description: "", canSignIn: false, permissions: [] },
    ]

export const initialUsers: User[] = liveMode
  ? []
  : [
      { id: "u1", name: "John Doe", email: "john@mavuno.org", roleId: "super-admin", access: "Both", status: "active" },
      { id: "u2", name: "Sharon Wanjiru", email: "sharon@mavuno.org", roleId: "lead-registrar", access: "Both", status: "active" },
      { id: "u3", name: "Dennis Otieno", email: "dennis@mavuno.org", roleId: "registrar", access: "MYA only", status: "active" },
      { id: "u4", name: "Faith Akinyi", email: "faith@mavuno.org", roleId: "registrar", access: "MYF only", status: "active" },
      { id: "u5", name: "Mercy Chebet", email: "mercy@mavuno.org", roleId: "registrar", access: "Both", status: "active" },
      { id: "u6", name: "Kevin Mutua", email: "kevin@mavuno.org", roleId: "registrar", access: "Both", status: "inactive" },
      { id: "u7", name: "", email: "brian@mavuno.org", roleId: "registrar", access: "MYF only", status: "pending" },
      { id: "u8", name: "Grace Njeri", email: "grace@mavuno.org", roleId: "super-admin", access: "Both", status: "active" },
    ]

// The system always keeps at least this many active Super admins, so losing one account never locks everyone out.
export const minSuperAdmins = 2

// The Super admin role is the locked one (its id is a sample slug here and a generated id in the database).
export const isSuperAdminRole = (roleId: string) => roleId === "super-admin" || initialRoles.find((role) => role.id === roleId)?.locked === true

export const activeSuperAdmins = (users: User[]) => users.filter((user) => isSuperAdminRole(user.roleId) && user.status === "active").length

// True when removing, deactivating or demoting this user would leave fewer than the minimum.
export const isNeededSuperAdmin = (users: User[], user: User) =>
  isSuperAdminRole(user.roleId) && user.status === "active" && activeSuperAdmins(users) <= minSuperAdmins

// Accounts removed in Users and roles keep their name on the records they made, marked "(removed)".
export const removedUsers: User[] = []
export const userName = (id: string) =>
  initialUsers.find((user) => user.id === id)?.name ??
  (removedUsers.find((user) => user.id === id) ? `${removedUsers.find((user) => user.id === id)!.name} (removed)` : "")
