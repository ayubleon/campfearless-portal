"use client"

import { ApiError, rpcOk } from "@/lib/api"
import type { RpcArgList } from "@/lib/rpc"
import { liveMode, supabase } from "@/lib/supabase"
import { useSession } from "@/components/session/session-provider"
import {
  byAccessThenPermissions,
  lockedFirst,
  campAccessOptions,
  initialRoles,
  initialUsers,
  isFacilitatorTeam,
  isNeededSuperAdmin,
  isSuperAdminRole,
  minSuperAdmins,
  permissions,
  type CampAccess,
  type Role,
  type User,
} from "@/lib/staff"
import * as React from "react"
import Link from "next/link"
import { IconPlus, IconUserPlus } from "@tabler/icons-react"
import { toast } from "sonner"
import { fullName } from "@/lib/records"

import { SortableHead } from "@/components/common/sortable-head"
import { byNumber, byRank, byText, useSortedRows } from "@/lib/sort"
import { currentUser } from "@/lib/session"
import { cn } from "@/lib/utils"
import { statusClass } from "@/lib/status"
import { useRowMotion } from "@/lib/use-row-motion"
import { Badge } from "@/ui/badge"
import { Button } from "@/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card"
import { DropdownMenuItem, DropdownMenuSeparator } from "@/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select"
import { Switch } from "@/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table"
import { useTabSwap } from "@/lib/use-tab-swap"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/tabs"
import { ConfirmDialog, InvitePerson, InviteDialog, RoleDraft, RoleDialog, MoreMenu } from "@/components/users-and-roles/users-roles-dialogs"
import { PermissionsTab, usePermissionsEditor } from "@/components/users-and-roles/permissions-tab"
import { History, MailX, Pencil, Send, Trash2, UserX } from "lucide-react"

// Saving a role (or anything else) calls refreshData, and the session provider then rebuilds every screen from scratch, which would put the page
// back on its first tab. The chosen tab is kept here, outside the component, so it survives that rebuild. It is still "users" on a fresh page load.
let rememberedTab = "users"

// A resend uses the facilitator saved on the invite. An invite made before facilitators were required has none saved, and there is no picker on a resend,
// so the database's "Pick someone..." would send people looking for one: say what to do instead.
const noFacilitatorSaved = "Pick someone who registered as a facilitator."
const resendProblem = (message: string) =>
  message === noFacilitatorSaved ? "This invite has no facilitator saved. Cancel it, then invite them again and pick them from the facilitator list." : message

export function UsersAndRolesScreen() {
  const { refreshData } = useSession()
  const [tab, setTabState] = React.useState(rememberedTab)
  const setTab = React.useCallback((next: string) => {
    rememberedTab = next
    setTabState(next)
  }, [])
  const [roles, setRoles] = React.useState(initialRoles)
  const [users, setUsers] = React.useState(initialUsers)
  const [inviteOpen, setInviteOpen] = React.useState(false)
  const [roleDialog, setRoleDialog] = React.useState<{ role: Role | null; team?: boolean } | null>(null)
  const [confirm, setConfirm] = React.useState<{
    title: string
    description: React.ReactNode
    confirmLabel: string
    showCancel?: boolean
    onConfirm: () => void
  } | null>(null)
  const permissionsEditor = usePermissionsEditor(roles, setRoles)
  const roleById = (id: string) => roles.find((role) => role.id === id)
  const usersIn = (roleId: string) => users.filter((user) => user.roleId === roleId).length

  // Heading clicks sort the tables. By default users follow the roles' order (most permissions first), then A to Z by first name inside a role.
  const roleOrder = lockedFirst([...roles].sort(byAccessThenPermissions)).map((role) => role.id)
  const byRoleOrder = (a: User, b: User) => roleOrder.indexOf(a.roleId) - roleOrder.indexOf(b.roleId)
  const roleNameOf = (id: string) => roles.find((role) => role.id === id)?.name ?? ""
  const displayName = (user: User) => user.name || user.email
  const statusRank = byRank(["active", "inactive", "pending"])
  const userMotion = useRowMotion(users, (user) => user.id)
  const {
    rows: sortedByHeading,
    sort: userSort,
    toggle: toggleUserSort,
  } = useSortedRows<User>(
    userMotion.rows,
    {
      user: (a, b) => byText(displayName(a), displayName(b)),
      role: (a, b) => byText(roleNameOf(a.roleId), roleNameOf(b.roleId)),
      access: (a, b) => byText(a.access, b.access),
      active: (a, b) => statusRank(a.status, b.status),
    },
    (a, b) => byRoleOrder(a, b) || byText(displayName(a), displayName(b))
  )
  const {
    rows: sortedRoles,
    sort: roleSort,
    toggle: toggleRoleSort,
  } = useSortedRows<Role>(
    roles,
    {
      role: (a, b) => byText(a.name, b.name),
      access: (a, b) => Number(b.canSignIn) - Number(a.canSignIn), // can sign in first
      users: (a, b) => byNumber(usersIn(a.id), usersIn(b.id)),
      permissions: (a, b) => byNumber(a.canSignIn ? a.permissions.length : -1, b.canSignIn ? b.permissions.length : -1),
    },
    // Roles that can sign in come first, then the others; inside each group the role with the most permissions leads (see lib/staff.ts). The locked
    // Super admin is always on top, whatever the sorting.
    byAccessThenPermissions
  )
  // Super admins stay at the top of the users list, whatever the sorting.
  const isSuperAdmin = (user: User) => roles.find((role) => role.id === user.roleId)?.locked === true
  const sortedUsers = [...sortedByHeading.filter(isSuperAdmin), ...sortedByHeading.filter((user) => !isSuperAdmin(user))]
  const signInRoles = lockedFirst(roles.filter((role) => role.canSignIn))
  const isProtected = (user: User) => user.email === currentUser.email || isNeededSuperAdmin(users, user)
  const updateUser = (id: string, patch: Partial<User>) => setUsers((current) => current.map((user) => (user.id === id ? { ...user, ...patch } : user)))
  const closeConfirm = () => setConfirm(null)
  // With the database connected each change is made there first (it enforces the rules, such as always two Super admins); false means it was refused.
  const commit = async <F extends "set_staff_role" | "set_staff_access" | "set_staff_status" | "remove_staff">(fn: F, ...args: RpcArgList<F>) => {
    if (!liveMode) return true
    try {
      await rpcOk(fn, ...args)
      return true
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Failed to save the change. Something went wrong on our end. Please try again.")
      return false
    }
  }
  // Sends (or resends) an invite through the server route, which holds the key that may create accounts.
  const sendInvite = async (email: string, roleId: string, access: CampAccess, person?: InvitePerson | null) => {
    const {
      data: { session },
    } = await supabase!.auth.getSession()
    const response = await fetch("/api/invite", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
      body: JSON.stringify({
        email,
        roleId,
        access,
        person: person ? { firstName: person.firstName, lastName: person.lastName, phone: person.phone } : undefined,
      }),
    })
    const answer = (await response.json().catch(() => null)) as { ok?: boolean; message?: string } | null
    if (!response.ok || !answer?.ok) throw new ApiError(answer?.message ?? "Failed to send the invite. Something went wrong on our end. Please try again.")
  }

  // A change the person has confirmed: made in the database first when it is connected, then shown in the lists, with a toast and the prompt closed.
  const applyConfirmed = async (changeInDatabase: () => Promise<unknown>, showInLists: () => void, successMessage: string) => {
    if (liveMode) await changeInDatabase()
    showInLists()
    toast.success(successMessage)
    closeConfirm()
  }
  const askToGetItClosed = (title: string, description: React.ReactNode) =>
    setConfirm({ title, description, confirmLabel: "Got it", showCancel: false, onConfirm: closeConfirm })

  const changeRole = async (user: User, roleId: string) => {
    if (!(await commit("set_staff_role", { staff_id: user.id, role: roleId }))) return
    updateUser(user.id, isSuperAdminRole(roleId) ? { roleId, access: "Both" } : { roleId })
    toast.success("Role successfully updated")
  }
  const changeCampAccess = async (user: User, access: string) => {
    const databaseAccess = access === "MYF only" ? "myf" : access === "MYA only" ? "mya" : "both"
    if (!(await commit("set_staff_access", { staff_id: user.id, access: databaseAccess }))) return
    updateUser(user.id, { access: access as CampAccess })
    toast.success("Camp access successfully updated")
  }
  const activateUser = async (user: User) => {
    if (!(await commit("set_staff_status", { staff_id: user.id, status: "active" }))) return
    updateUser(user.id, { status: "active" })
    toast.success("User successfully activated")
  }
  const askToDeactivate = (user: User) =>
    setConfirm({
      title: "Deactivate user?",
      description: (
        <>
          <strong className="text-foreground">{user.name || user.email}</strong> will be signed out and can't sign in again until you activate them.
        </>
      ),
      confirmLabel: "Deactivate user",
      onConfirm: () =>
        applyConfirmed(
          () => rpcOk("set_staff_status", { staff_id: user.id, status: "inactive" }),
          () => updateUser(user.id, { status: "inactive" }),
          "User successfully deactivated"
        ),
    })
  const resendInvite = async (user: User) => {
    if (liveMode) {
      try {
        await sendInvite(user.email, user.roleId, user.access)
      } catch (error) {
        toast.error(error instanceof ApiError ? resendProblem(error.message) : "Failed to resend the invite.")
        return
      }
    }
    toast.success("Invite successfully resent")
  }
  // A person the database no longer finds was already removed (from another window or by another admin): the list only has to catch up, so
  // the row goes instead of staying behind with "That user wasn't found".
  const removeStaffRecord = async (id: string) => {
    try {
      await rpcOk("remove_staff", { staff_id: id })
    } catch (error) {
      if (!(error instanceof ApiError && error.reason === "not_found")) throw error
    }
  }
  const dropFromUsers = (id: string) => setUsers((current) => current.filter((item) => item.id !== id))
  const askToCancelInvite = (user: User) =>
    setConfirm({
      title: "Cancel invite?",
      description: (
        <>
          The invite to <strong className="text-foreground">{user.email}</strong> stops working. You can invite them again later.
        </>
      ),
      confirmLabel: "Cancel invite",
      onConfirm: () =>
        applyConfirmed(
          () => removeStaffRecord(user.id),
          () => dropFromUsers(user.id),
          "Invite successfully cancelled"
        ),
    })
  const askToRemoveUser = (user: User) => {
    if (!isProtected(user)) {
      setConfirm({
        title: "Remove user?",
        description: (
          <>
            <strong className="text-foreground">{user.name || user.email}</strong> will no longer be able to access the system. Their name stays in the audit
            log, marked (removed).
          </>
        ),
        confirmLabel: "Remove user",
        onConfirm: () =>
          applyConfirmed(
            () => removeStaffRecord(user.id),
            () => dropFromUsers(user.id),
            "User successfully removed"
          ),
      })
      return
    }
    if (user.email === currentUser.email) {
      askToGetItClosed(
        "You can't remove yourself",
        <>
          Ask another <strong className="text-foreground">Super admin</strong> to remove your account.
        </>
      )
      return
    }
    askToGetItClosed(
      `Can't remove ${user.name}`,
      <>
        <strong className="text-foreground">{user.name}</strong> is one of the {minSuperAdmins} Super admins the system must always have. Make someone else a
        Super admin first.
      </>
    )
  }
  const askToDeleteRole = (role: Role) => {
    const count = usersIn(role.id)
    if (role.locked) {
      askToGetItClosed(
        "Super admin can't be deleted",
        <>
          The <strong className="text-foreground">Super admin</strong> role is locked so someone can always manage the system.
        </>
      )
      return
    }
    if (count > 0) {
      setConfirm({
        title: `Can't delete ${role.name} yet`,
        description: (
          <>
            <strong className="text-foreground">
              {count} {count === 1 ? "person has" : "people have"}
            </strong>{" "}
            an account in this role. Move them to another role first, then delete it.
          </>
        ),
        confirmLabel: "Show users",
        onConfirm: () => {
          setTab("users")
          closeConfirm()
        },
      })
      return
    }
    setConfirm({
      title: "Delete role?",
      description: (
        <>
          This permanently deletes the <strong className="text-foreground">{role.name}</strong> role.
        </>
      ),
      confirmLabel: "Delete role",
      onConfirm: () =>
        applyConfirmed(
          () => rpcOk("delete_role", { role_id: role.id }),
          () => setRoles((current) => current.filter((item) => item.id !== role.id)),
          "Role successfully deleted"
        ),
    })
  }
  const inviteUser = async (invite: Parameters<React.ComponentProps<typeof InviteDialog>["onInvite"]>[0]) => {
    if (liveMode) {
      await sendInvite(invite.email, invite.roleId, invite.access, invite.person)
      toast.success("Invite successfully sent")
      setInviteOpen(false)
      await refreshData(["staff"])
      return
    }
    setUsers((current) => [
      ...current,
      {
        email: invite.email,
        roleId: invite.roleId,
        access: invite.access,
        id: `u-${Date.now()}`,
        name: invite.person ? fullName(invite.person) : "",
        status: "pending",
      },
    ])
    setInviteOpen(false)
    toast.success("Invite successfully sent")
  }

  const renderRoleTable = (list: Role[]) => (
    <div className="-mx-(--card-spacing) overflow-x-auto border-y sm:mx-0 sm:rounded-2xl sm:border">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <SortableHead label="Role" sortKey="role" sort={roleSort} onSort={toggleRoleSort} />
            <SortableHead label="System access" sortKey="access" sort={roleSort} onSort={toggleRoleSort} />
            <TableHead className="whitespace-nowrap">Facilitator team</TableHead>
            <SortableHead label="Users" sortKey="users" sort={roleSort} onSort={toggleRoleSort} />
            <SortableHead label="Permissions" sortKey="permissions" sort={roleSort} onSort={toggleRoleSort} />
            <TableHead className="w-10">
              <span className="sr-only">More actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lockedFirst(list).map((role) => {
            const access = role.canSignIn ? "Can sign in" : "No access"
            return (
              <TableRow key={role.id} className="hover:bg-muted/50">
                <TableCell className="whitespace-nowrap font-medium">
                  <span className="flex items-center gap-2">
                    {role.name}
                    {role.locked && (
                      <Badge variant="outline" className={statusClass("Locked")}>
                        Locked
                      </Badge>
                    )}
                  </span>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <Badge variant="outline" className={cn("whitespace-nowrap", statusClass(access))}>
                    {access}
                  </Badge>
                </TableCell>
                <TableCell className="whitespace-nowrap">{isFacilitatorTeam(role) ? "Yes" : <span className="text-muted-foreground">-</span>}</TableCell>
                <TableCell className="whitespace-nowrap tabular-nums">{usersIn(role.id)}</TableCell>
                <TableCell className="whitespace-nowrap tabular-nums">{role.canSignIn ? `${role.permissions.length} of ${permissions.length}` : "-"}</TableCell>
                <TableCell className="whitespace-nowrap">
                  <MoreMenu>
                    <DropdownMenuItem disabled={role.locked} onSelect={() => setRoleDialog({ role })}>
                      <Pencil />
                      Edit role
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => askToDeleteRole(role)}>
                      <Trash2 />
                      Delete role
                    </DropdownMenuItem>
                  </MoreMenu>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )

  const saveRole = async (draft: RoleDraft) => {
    const editing = roleDialog?.role
    if (liveMode) {
      const copied =
        !editing && draft.canSignIn && draft.startFrom !== "none"
          ? (roleById(draft.startFrom)?.permissions ?? [])
          : editing && draft.canSignIn
            ? editing.permissions
            : []
      const saved = (await rpcOk("save_role", {
        role_id: editing?.id ?? null,
        name: draft.name,
        description: draft.description,
        can_sign_in: draft.canSignIn,
        permissions: copied,
      })) as { id?: string } | null
      const savedId = editing?.id ?? saved?.id
      // A role that can't sign in is always a facilitator team, so the switch only matters for roles that can.
      if (draft.canSignIn && savedId) await rpcOk("set_role_team", { role_id: savedId, is_team: draft.facilitatorTeam })
      toast.success(editing ? "Role successfully updated" : "Role successfully added")
      setRoleDialog(null)
      await refreshData(["staff"])
      return
    }
    if (editing) {
      setRoles((current) =>
        current.map((role) =>
          role.id === editing.id
            ? {
                ...role,
                name: draft.name,
                description: draft.description,
                canSignIn: draft.canSignIn,
                facilitatorTeam: draft.canSignIn && draft.facilitatorTeam,
                permissions: draft.canSignIn ? role.permissions : [],
              }
            : role
        )
      )
      toast.success("Role successfully updated")
    } else {
      const copied = draft.canSignIn && draft.startFrom !== "none" ? (roleById(draft.startFrom)?.permissions ?? []) : []
      setRoles((current) => [
        ...current,
        {
          id: `role-${Date.now()}`,
          name: draft.name,
          description: draft.description,
          canSignIn: draft.canSignIn,
          facilitatorTeam: draft.canSignIn && draft.facilitatorTeam,
          permissions: [...copied],
        },
      ])
      toast.success("Role successfully added")
    }
    setRoleDialog(null)
  }

  const { shown, phase, ref: swapRef } = useTabSwap(tab)

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6">
      <Tabs value={tab} onValueChange={setTab} className="gap-4">
        <TabsList>
          <TabsTrigger className="w-full" value="users">
            Users
          </TabsTrigger>
          <TabsTrigger className="w-full" value="roles">
            Roles
          </TabsTrigger>
          <TabsTrigger className="w-full" value="permissions">
            Permissions{permissionsEditor.permChanges.length > 0 && <span aria-label="Unsaved changes" className="size-1.5 rounded-full bg-foreground" />}
          </TabsTrigger>
        </TabsList>

        <div ref={swapRef as React.Ref<HTMLDivElement>} data-swap={phase} className="flex flex-col gap-4">
          {shown === "users" && (
            <TabsContent value="users" forceMount>
              <Card className="min-w-0">
                <CardHeader>
                  <CardTitle className="text-base">Users</CardTitle>
                  <CardDescription>Everyone with an account. Deactivating a user blocks sign in but keeps their history.</CardDescription>
                  <CardAction>
                    <Button type="button" onClick={() => setInviteOpen(true)}>
                      <IconUserPlus />
                      Invite user
                    </Button>
                  </CardAction>
                </CardHeader>
                <CardContent>
                  <div className="-mx-(--card-spacing) overflow-x-auto border-y sm:mx-0 sm:rounded-2xl sm:border">
                    <Table>
                      <TableHeader className="bg-muted/50">
                        <TableRow>
                          <SortableHead label="User" sortKey="user" sort={userSort} onSort={toggleUserSort} />
                          <SortableHead label="Role" sortKey="role" sort={userSort} onSort={toggleUserSort} />
                          <SortableHead label="Camp access" sortKey="access" sort={userSort} onSort={toggleUserSort} />
                          <SortableHead label="Active" sortKey="active" sort={userSort} onSort={toggleUserSort} />
                          <TableHead className="w-10">
                            <span className="sr-only">More actions</span>
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sortedUsers.map((user) => {
                          const you = user.email === currentUser.email
                          const locked = isProtected(user)
                          return (
                            <TableRow key={user.id} className={cn("hover:bg-muted/50", userMotion.leaving(user.id) && "row-leaving")}>
                              <TableCell className="whitespace-nowrap">
                                {user.status === "pending" ? (
                                  <div className="font-medium">{user.email}</div>
                                ) : (
                                  <>
                                    <div className="font-medium">
                                      {user.name}
                                      {you && <span className="font-normal text-muted-foreground"> (you)</span>}
                                    </div>
                                    <div className="text-muted-foreground">{user.email}</div>
                                  </>
                                )}
                              </TableCell>
                              <TableCell className="whitespace-nowrap">
                                <Select value={user.roleId} disabled={locked} onValueChange={(roleId) => changeRole(user, roleId)}>
                                  <SelectTrigger className="w-44" aria-label={`Role for ${user.email}`}>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {signInRoles.map((role) => (
                                      <SelectItem key={role.id} value={role.id}>
                                        {role.name}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </TableCell>
                              <TableCell className="whitespace-nowrap">
                                <Select
                                  value={isSuperAdminRole(user.roleId) ? "Both" : user.access}
                                  disabled={isSuperAdminRole(user.roleId)}
                                  onValueChange={(access) => changeCampAccess(user, access)}
                                >
                                  <SelectTrigger className="w-36" aria-label={`Camp access for ${user.email}`}>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {campAccessOptions.map((option) => (
                                      <SelectItem key={option} value={option}>
                                        {option}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </TableCell>
                              <TableCell className="whitespace-nowrap">
                                {user.status === "pending" ? (
                                  <Badge variant="outline" className={cn("whitespace-nowrap", statusClass("Invite pending"))}>
                                    Invite pending
                                  </Badge>
                                ) : (
                                  <Switch
                                    checked={user.status === "active"}
                                    disabled={locked}
                                    aria-label={`Active: ${user.email}`}
                                    onCheckedChange={(checked) => (checked ? activateUser(user) : askToDeactivate(user))}
                                  />
                                )}
                              </TableCell>
                              <TableCell className="whitespace-nowrap">
                                <MoreMenu>
                                  {user.status === "pending" ? (
                                    <>
                                      <DropdownMenuItem onSelect={() => resendInvite(user)}>
                                        <Send />
                                        Resend invite
                                      </DropdownMenuItem>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem variant="destructive" onSelect={() => askToCancelInvite(user)}>
                                        <MailX />
                                        Cancel invite
                                      </DropdownMenuItem>
                                    </>
                                  ) : (
                                    <>
                                      <DropdownMenuItem asChild>
                                        <Link href={`/audit-log?q=${encodeURIComponent(user.name)}`}>
                                          <History />
                                          View activity
                                        </Link>
                                      </DropdownMenuItem>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem variant="destructive" onSelect={() => askToRemoveUser(user)}>
                                        <UserX />
                                        Remove user
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                </MoreMenu>
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          )}

          {shown === "roles" && (
            <TabsContent value="roles" forceMount className="flex flex-col gap-4">
              <Card className="min-w-0">
                <CardHeader>
                  <CardTitle className="text-base">Roles</CardTitle>
                  <CardDescription>Roles with system access can sign in. The others only tag people, like teams.</CardDescription>
                  <CardAction>
                    <Button type="button" onClick={() => setRoleDialog({ role: null })}>
                      <IconPlus />
                      Add role
                    </Button>
                  </CardAction>
                </CardHeader>
                <CardContent>{renderRoleTable(sortedRoles)}</CardContent>
              </Card>
            </TabsContent>
          )}

          {shown === "permissions" && <PermissionsTab editor={permissionsEditor} roles={roles} />}
        </div>
      </Tabs>

      <InviteDialog open={inviteOpen} roles={roles} users={users} onClose={() => setInviteOpen(false)} onInvite={inviteUser} />
      <RoleDialog
        open={roleDialog !== null}
        role={roleDialog?.role ?? null}
        team={roleDialog?.team ?? false}
        roles={roles}
        userCount={roleDialog?.role ? usersIn(roleDialog.role.id) : 0}
        onClose={() => setRoleDialog(null)}
        onSave={saveRole}
      />
      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.title ?? ""}
        description={confirm?.description}
        confirmLabel={confirm?.confirmLabel ?? ""}
        showCancel={confirm?.showCancel}
        onCancel={closeConfirm}
        onConfirm={() => confirm?.onConfirm()}
      />
    </main>
  )
}
