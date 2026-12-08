"use client"

import { LoadingButton } from "@/components/common/loading-button"
import { LeaveGuard } from "@/components/common/leave-guard"
import { useAction } from "@/lib/use-action"
import { rpcOk } from "@/lib/api"
import { liveMode } from "@/lib/supabase"
import { byAccessThenPermissions, lockedFirst, permissionGroups, permissions, type Role } from "@/lib/staff"
import * as React from "react"
import { AlertCircle } from "lucide-react"
import { IconShieldCog } from "@tabler/icons-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import { statusClass } from "@/lib/status"
import { Badge } from "@/ui/badge"
import { Button } from "@/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card"
import { Checkbox } from "@/ui/checkbox"
import { Dialog, DialogContent, DialogFooter } from "@/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table"
import { TabsContent } from "@/ui/tabs"
import { DialogTop } from "@/components/users-and-roles/users-roles-dialogs"

export function usePermissionsEditor(roles: Role[], setRoles: React.Dispatch<React.SetStateAction<Role[]>>) {
  // Permissions by role are read-only until Edit: ticks only change this draft, and Save changes (after a review) writes them.
  const [permDraft, setPermDraft] = React.useState<Record<string, string[]> | null>(null)
  const [permReview, setPermReview] = React.useState(false)
  const permSave = useAction()
  const permChanges = React.useMemo(() => {
    if (!permDraft) return []
    return roles
      .filter((role) => role.canSignIn && !role.locked && permDraft[role.id])
      .flatMap((role) => {
        const before = role.permissions
        const after = permDraft[role.id]
        return [
          ...after.filter((id) => !before.includes(id)).map((id) => ({ role, id, granted: true })),
          ...before.filter((id) => !after.includes(id)).map((id) => ({ role, id, granted: false })),
        ]
      })
  }, [permDraft, roles])
  const permLabel = (id: string) => permissions.find((item) => item.id === id)?.label ?? id
  const startPermEdit = () =>
    setPermDraft(Object.fromEntries(roles.filter((role) => role.canSignIn && !role.locked).map((role) => [role.id, [...role.permissions]])))
  const togglePermDraft = (role: Role, permissionId: string, granted: boolean) =>
    setPermDraft(
      (current) =>
        current && {
          ...current,
          [role.id]: granted
            ? [...(current[role.id] ?? role.permissions), permissionId]
            : (current[role.id] ?? role.permissions).filter((id) => id !== permissionId),
        }
    )
  const savePermissions = async () => {
    const changedRoles = roles.filter((role) => permChanges.some((change) => change.role.id === role.id))
    const saved = await permSave.run(async () => {
      if (liveMode) {
        for (const role of changedRoles)
          await rpcOk("save_role", {
            role_id: role.id,
            name: role.name,
            description: role.description,
            can_sign_in: role.canSignIn,
            permissions: permDraft?.[role.id] ?? role.permissions,
          })
      }
    }, "save permissions")
    if (!saved) return
    setRoles((current) =>
      current.map((item) => (permDraft?.[item.id] && changedRoles.some((role) => role.id === item.id) ? { ...item, permissions: permDraft[item.id] } : item))
    )
    setPermReview(false)
    setPermDraft(null)
    toast.success("Permissions successfully saved")
  }
  return { permDraft, setPermDraft, permReview, setPermReview, permSave, permChanges, permLabel, startPermEdit, togglePermDraft, savePermissions }
}

export type PermissionsEditor = ReturnType<typeof usePermissionsEditor>

export function PermissionsTab({ editor, roles }: { editor: PermissionsEditor; roles: Role[] }) {
  const { permDraft, setPermDraft, permReview, setPermReview, permSave, permChanges, permLabel, startPermEdit, togglePermDraft, savePermissions } = editor
  const signInRoles = lockedFirst(roles.filter((role) => role.canSignIn).sort(byAccessThenPermissions))
  return (
    <>
      <TabsContent value="permissions" forceMount className="flex flex-col gap-4">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Permissions by role</CardTitle>
            <CardDescription>Only roles with system access appear here.</CardDescription>
            {!permDraft && (
              <CardAction>
                <Button type="button" onClick={startPermEdit}>
                  <IconShieldCog />
                  Edit permissions
                </Button>
              </CardAction>
            )}
          </CardHeader>
          <CardContent>
            <div className="-mx-(--card-spacing) overflow-x-auto border-y sm:mx-0 sm:rounded-2xl sm:border">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="whitespace-nowrap">Permission</TableHead>
                    {signInRoles.map((role) => (
                      <TableHead key={role.id} className="whitespace-nowrap">
                        {role.name}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {permissionGroups.map((group) => (
                    <React.Fragment key={group.label}>
                      <TableRow className="bg-muted/30 hover:bg-muted/30">
                        <TableCell colSpan={signInRoles.length + 1} className="whitespace-nowrap py-2 text-xs font-medium text-muted-foreground">
                          {group.label}
                        </TableCell>
                      </TableRow>
                      {group.permissions.map((permission: { id: string; label: string; sensitive?: boolean }) => (
                        <TableRow key={permission.id} className="hover:bg-muted/50">
                          <TableCell className="whitespace-nowrap">
                            <span className="flex items-center gap-2">
                              {permission.label}
                              {permission.sensitive && (
                                <Badge variant="outline" className={statusClass("Sensitive")}>
                                  Sensitive
                                </Badge>
                              )}
                            </span>
                          </TableCell>
                          {signInRoles.map((role) => (
                            <TableCell key={role.id} className="whitespace-nowrap">
                              <Checkbox
                                checked={(permDraft?.[role.id] ?? role.permissions).includes(permission.id)}
                                disabled={role.locked || !permDraft}
                                aria-label={`${role.name}: ${permission.label}`}
                                className={cn(
                                  permDraft && permChanges.some((change) => change.role.id === role.id && change.id === permission.id) && "ring-3 ring-ring/40"
                                )}
                                onCheckedChange={(checked) => togglePermDraft(role, permission.id, checked === true)}
                              />
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </React.Fragment>
                  ))}
                </TableBody>
              </Table>
            </div>
            {permDraft && (
              <div className="flex items-center justify-between gap-3 pt-4">
                <p className="text-xs text-muted-foreground">
                  {permChanges.length === 0 ? "No changes yet." : `${permChanges.length} unsaved ${permChanges.length === 1 ? "change" : "changes"}.`}
                </p>
                <div className="flex gap-3">
                  <Button type="button" variant="outline" onClick={() => setPermDraft(null)}>
                    Cancel
                  </Button>
                  <Button type="button" disabled={permChanges.length === 0} onClick={() => setPermReview(true)}>
                    Save permissions
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </TabsContent>
      <Dialog open={permReview} onOpenChange={(open) => !permSave.pending && setPermReview(open)}>
        <DialogContent showCloseButton={false} className="sm:max-w-lg">
          <DialogTop
            title="Review permission changes"
            description="Check these changes before you save them."
            closeLabel="Close review dialog"
            onClose={() => setPermReview(false)}
          />
          <div className="flex max-h-72 flex-col gap-2 overflow-y-auto">
            {permChanges.map((change) => (
              <div key={`${change.role.id}-${change.id}`} className="rounded-2xl border bg-muted/20 px-4 py-3">
                <div className="text-sm text-muted-foreground">
                  {change.role.name}: {permLabel(change.id)}
                </div>
                <div className="text-sm text-muted-foreground">
                  {change.granted ? "Off" : "On"} → <strong className="text-foreground">{change.granted ? "On" : "Off"}</strong>
                </div>
              </div>
            ))}
          </div>
          {permChanges.some((change) => change.granted && permissions.find((item) => item.id === change.id)?.sensitive) && (
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
              Some of these give access to sensitive camper information.
            </p>
          )}
          <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
            <Button type="button" variant="outline" disabled={permSave.pending} onClick={() => setPermReview(false)}>
              Cancel
            </Button>
            <LoadingButton type="button" pending={permSave.pending} loadingLabel="Saving..." onClick={() => void savePermissions()}>
              Save changes
            </LoadingButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <LeaveGuard active={permDraft !== null && permChanges.length > 0} unsaved={["Permissions by role"]} />
    </>
  )
}
