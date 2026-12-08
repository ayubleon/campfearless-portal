"use client"

import { LoadingButton } from "@/components/common/loading-button"
import { useAction } from "@/lib/use-action"
import { isEmail, placeNameMaxChars } from "@/lib/validation"
import { campAccessOptions, type CampAccess, type Role, type User } from "@/lib/staff"
import * as React from "react"
import { useResetState } from "@/lib/use-reset-state"
import { AlertCircle, X } from "lucide-react"
import { IconDotsVertical } from "@tabler/icons-react"
import { IconSearch } from "@tabler/icons-react"
import { facilitators as facilitatorRecords, fullName } from "@/lib/records"
import { currentEditionIds } from "@/lib/editions"

import { cn } from "@/lib/utils"
import { Field } from "@/components/common/field"
import { Button, buttonVariants } from "@/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/ui/dropdown-menu"
import { Input } from "@/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select"
import { Switch } from "@/ui/switch"

export function DialogTop({
  title,
  description,
  onClose,
  closeLabel,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  onClose: () => void
  closeLabel: string
}) {
  return (
    <DialogHeader className="relative space-y-1 text-left">
      <DialogTitle className="text-base font-bold leading-none tracking-tight">{title}</DialogTitle>
      {description && <DialogDescription className="text-sm text-muted-foreground">{description}</DialogDescription>}
      <Button type="button" variant="ghost" size="icon" aria-label={closeLabel} className="absolute right-0 top-0" onClick={onClose}>
        <X className="size-4" />
      </Button>
    </DialogHeader>
  )
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  showCancel = true,
  onCancel,
  onConfirm,
}: {
  open: boolean
  title: string
  description: React.ReactNode
  confirmLabel: string
  showCancel?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const { pending, run } = useAction()
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
        <DialogHeader className="relative space-y-1 text-left">
          <DialogTitle className="flex items-center gap-2 pr-8 text-base font-bold leading-none tracking-tight">
            <AlertCircle className="text-destructive" />
            {title}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">{description}</DialogDescription>
          <Button type="button" variant="ghost" size="icon" aria-label="Close confirmation" className="absolute right-0 top-0" onClick={onCancel}>
            <X className="size-4" />
          </Button>
        </DialogHeader>
        <DialogFooter className={cn("mt-4 gap-3 sm:mt-6", showCancel ? "grid grid-cols-2 sm:justify-stretch" : "flex-row justify-end")}>
          {showCancel && (
            <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>
              Cancel
            </Button>
          )}
          <LoadingButton
            type="button"
            pending={pending}
            loadingLabel="Working..."
            onClick={() => (showCancel ? run(onConfirm, "complete the action") : onConfirm())}
          >
            {confirmLabel}
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// Invite user starts with the role, then the person: someone who registered as a facilitator. Choosing them fills in their name and phone,
// so the pending invite shows who it is for, and confirms they are a real facilitator before they get a system account. The email is still
// typed by hand (facilitators don't give one). A Super admin isn't a facilitator, so inviting one can skip this and take just an email.
export type InvitePerson = { firstName: string; lastName: string; phone: string; team: string }

function FacilitatorPicker({
  roleName,
  picked,
  required,
  problem,
  onPick,
}: {
  roleName: string
  picked: InvitePerson | null
  required: boolean
  problem: string
  onPick: (person: InvitePerson | null) => void
}) {
  const [query, setQuery] = React.useState("")
  const headingId = React.useId()
  // The open edition's facilitators (once each), people on the chosen role's team first.
  const people = React.useMemo(() => {
    const seen = new Set<string>()
    return facilitatorRecords
      .filter((record) => currentEditionIds.includes(record.editionId))
      .filter((record) => (seen.has(record.phone) ? false : (seen.add(record.phone), true)))
      .map((record) => ({ firstName: record.firstName, lastName: record.lastName, phone: record.phone, team: record.team }))
      .sort((a, b) => Number(b.team === roleName) - Number(a.team === roleName) || fullName(a).localeCompare(fullName(b)))
  }, [roleName])
  const shown = people.filter((person) => `${fullName(person)} ${person.phone} ${person.team}`.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 50)
  const onTeam = roleName ? people.filter((person) => person.team === roleName).length : 0

  return (
    // A group, not a <label> like the other fields: a label passes any click inside it on to its first control, and once someone is picked
    // that is Clear, so a tap on a phone picked the person and then cleared them at once (the list vanished and the field stayed empty).
    <div role="group" aria-labelledby={headingId} className="flex flex-col gap-2 text-sm font-medium">
      <span id={headingId}>{required ? "Facilitator" : "Facilitator (optional)"}</span>
      {picked ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl border bg-muted/20 px-3 py-2 text-sm font-normal">
          <div className="min-w-0">
            <div className="truncate font-medium">{fullName(picked)}</div>
            <div className="truncate text-muted-foreground tabular-nums">
              {picked.phone} · {picked.team}
            </div>
          </div>
          {/* Says whose pick it clears, so a screen reader announces more than "Clear". */}
          <Button type="button" variant="outline" size="sm" aria-label={`Clear ${fullName(picked)}`} onClick={() => onPick(null)}>
            Clear
          </Button>
        </div>
      ) : (
        // One search box: matches show inline below it (not in a popup, so they stay inside the dialog) once something is typed. The box is not focused on its own:
        // on a phone that raises the keyboard, which moves the list under the finger so the tap on a name misses. Tapping a name also keeps focus where it is
        // (onMouseDown), so a keyboard that is already up doesn't fold away and shift the list mid-tap.
        <div className="flex flex-col gap-2">
          <div className="relative">
            <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search facilitator by name, phone or team"
              placeholder="Search by name, phone or team"
              className="bg-input/50 pl-8"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          {query.trim() !== "" && (
            <div className="flex max-h-48 flex-col gap-2 overflow-y-auto rounded-2xl border p-2" aria-label="Matching registered facilitators" role="group">
              {shown.length === 0 && (
                <p className="px-2 py-3 text-sm font-normal text-muted-foreground">
                  {people.length === 0 ? "No facilitators have registered for this camp yet." : "No one matches that search."}
                </p>
              )}
              {shown.map((person) => (
                <button
                  key={person.phone}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  className="flex flex-col rounded-md px-2 py-1.5 text-left text-sm font-normal hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                  onClick={() => {
                    onPick(person)
                    setQuery("")
                  }}
                >
                  <span className="font-medium">{fullName(person)}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {person.phone} · {person.team}
                    {roleName && person.team === roleName ? " · on this team" : ""}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {problem && <p className="text-sm font-normal text-destructive">{problem}</p>}
      <span className="flex flex-col text-sm font-normal text-muted-foreground">
        <span>
          {required ? "They need to have registered as a facilitator first." : "Super admins don't have to be facilitators, so you can leave this empty."}
        </span>
        {roleName && onTeam > 0 && (
          <span>
            {onTeam} {onTeam === 1 ? "facilitator is" : "facilitators are"} on the {roleName} team.
          </span>
        )}
      </span>
    </div>
  )
}

export function InviteDialog({
  open,
  roles,
  users,
  onClose,
  onInvite,
}: {
  open: boolean
  roles: Role[]
  users: User[]
  onClose: () => void
  onInvite: (user: Omit<User, "id" | "name" | "status"> & { person: InvitePerson | null }) => void | Promise<void>
}) {
  const { pending, run } = useAction()
  const [email, setEmail] = useResetState("", open)
  const [roleId, setRoleId] = useResetState("", open)
  const [access, setAccess] = useResetState("", open)
  const [person, setPerson] = useResetState<InvitePerson | null>(null, open)
  const taken = users.some((user) => user.email.toLowerCase() === email.trim().toLowerCase())
  // A Super admin always has access to both camps.
  const superAdmin = roles.find((role) => role.id === roleId)?.locked === true
  const signInRoleNamed = (name: string) => roles.find((role) => role.name === name && role.canSignIn && !role.locked)
  // A facilitator whose team can't sign in (Kitchen crew, Security...) can't be invited into any role but Super admin; the database
  // refuses it too (migration 0075). The reason shows under the picked person.
  const teamProblem =
    person && !superAdmin && !signInRoleNamed(person.team) ? `${person.firstName} is on ${person.team}, which can't sign in to the portal.` : ""
  const valid = isEmail(email) && !taken && roleId !== "" && (superAdmin || access !== "") && (superAdmin || person !== null) && teamProblem === ""
  const roleName = roles.find((role) => role.id === roleId)?.name ?? ""

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)] gap-4 p-4 sm:max-w-lg sm:p-6">
        <DialogTop title="Invite user" description="We'll email them a link to set up their account." onClose={onClose} closeLabel="Close invite user" />
        <div className="flex min-h-0 flex-col">
          <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-1 sm:-mx-6 sm:px-6">
            {/* Role and camp access together decide what the person can do, so they sit side by side, first. */}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Role">
                <Select
                  value={roleId}
                  onValueChange={(next) => {
                    setRoleId(next)
                    if (roles.find((role) => role.id === next)?.locked) setAccess("Both")
                  }}
                >
                  <SelectTrigger className="w-full bg-input/50">
                    <SelectValue placeholder="Choose a role" />
                  </SelectTrigger>
                  <SelectContent>
                    {roles
                      .filter((role) => role.canSignIn)
                      .map((role) => (
                        <SelectItem key={role.id} value={role.id}>
                          {role.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Camp access">
                <Select value={superAdmin ? "Both" : access} onValueChange={setAccess} disabled={superAdmin}>
                  <SelectTrigger className="w-full bg-input/50">
                    <SelectValue placeholder="Choose camp access" />
                  </SelectTrigger>
                  <SelectContent>
                    {campAccessOptions.map((option) => (
                      <SelectItem key={option} value={option}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
            {/* The role comes first: it decides whether a facilitator is needed, and puts that team's facilitators at the top of the search. */}
            {roleId !== "" && (
              <>
                <FacilitatorPicker roleName={roleName} picked={person} required={!superAdmin} problem={teamProblem} onPick={setPerson} />
                <Field label="Email">
                  <Input type="email" className="bg-input/50" placeholder="name@mavuno.org" value={email} onChange={(event) => setEmail(event.target.value)} />
                  {taken && <span className="text-sm font-normal text-destructive">This email already has an account.</span>}
                </Field>
              </>
            )}
          </div>
          <DialogFooter className="-mx-4 -mb-4 mt-4 shrink-0 flex-col gap-3 px-4 py-4 sm:-mx-6 sm:-mb-6 sm:mt-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="text-sm text-muted-foreground">No email? Ask them to check Spam or Promotions.</p>
            <div className="flex shrink-0 justify-end gap-3">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <LoadingButton
                type="button"
                pending={pending}
                loadingLabel="Sending..."
                disabled={!valid}
                onClick={() =>
                  run(() => onInvite({ email: email.trim(), roleId, access: (superAdmin ? "Both" : access) as CampAccess, person }), "send the invite")
                }
              >
                Send invite
              </LoadingButton>
            </div>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export type RoleDraft = { name: string; description: string; canSignIn: boolean; facilitatorTeam: boolean; startFrom: string }

export function RoleDialog({
  open,
  role,
  team = false,
  roles,
  userCount,
  onClose,
  onSave,
}: {
  open: boolean
  role: Role | null
  team?: boolean
  roles: Role[]
  userCount: number
  onClose: () => void
  onSave: (draft: RoleDraft) => void | Promise<void>
}) {
  const { pending, run } = useAction()
  // Starts over each time the dialog opens, and for a different role or a team: the key changes with all three.
  const [draft, setDraft] = useResetState<RoleDraft>(
    {
      name: role?.name ?? "",
      description: role?.description ?? "",
      canSignIn: role?.canSignIn ?? false, // a new role starts with no sign-in, so access is always a deliberate choice
      facilitatorTeam: role?.facilitatorTeam ?? false,
      startFrom: "none",
    },
    open ? `${role?.id ?? "new"}|${team}` : ""
  )
  const duplicate = roles.some((other) => other.id !== role?.id && other.name.toLowerCase() === draft.name.trim().toLowerCase())
  const signInLocked = Boolean(role && role.canSignIn && userCount > 0)
  const valid = draft.name.trim() !== "" && !duplicate

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
        <DialogTop
          title={role ? "Edit role" : team ? "Add team" : "Add role"}
          onClose={onClose}
          closeLabel={role ? "Close edit role" : team ? "Close add team" : "Close add role"}
        />
        <div className="flex flex-col gap-4 pt-4">
          <Field label="Role name">
            <Input
              className="bg-input/50"
              maxLength={placeNameMaxChars}
              placeholder="e.g. Medical, Media, Security"
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            />
            {duplicate && <span className="text-sm font-normal text-destructive">A role with this name already exists.</span>}
          </Field>
          <label className={cn("flex flex-col gap-2 rounded-2xl border bg-muted/30 p-4 text-sm", !signInLocked && "cursor-pointer")}>
            <span className="flex items-center gap-2 font-medium">
              <Switch
                aria-label="Allow system sign-in"
                checked={draft.canSignIn}
                disabled={signInLocked}
                onCheckedChange={(canSignIn) => setDraft({ ...draft, canSignIn })}
              />
              Allow system sign-in
            </span>
            <span className="pl-10 text-muted-foreground">
              {signInLocked
                ? `${userCount} ${userCount === 1 ? "person has" : "people have"} an account in this role. Move them to another role before switching this off.`
                : "When off, this role only tags people on their records. Nobody in it gets a login."}
            </span>
          </label>
          {draft.canSignIn && (
            <label className="flex cursor-pointer flex-col gap-2 rounded-2xl border bg-muted/30 p-4 text-sm">
              <span className="flex items-center gap-2 font-medium">
                <Switch
                  aria-label="Show in facilitator registration"
                  checked={draft.facilitatorTeam}
                  onCheckedChange={(facilitatorTeam) => setDraft({ ...draft, facilitatorTeam })}
                />
                Show in facilitator registration
              </span>
              <span className="pl-10 text-muted-foreground">
                Facilitators can pick this role as their team when they sign up. Keep it off for staff roles like Finance.
              </span>
            </label>
          )}
          {!role && draft.canSignIn && (
            <Field label="Copy permissions from">
              <Select value={draft.startFrom} onValueChange={(startFrom) => setDraft({ ...draft, startFrom })}>
                <SelectTrigger className="w-full bg-input/50">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None, I'll choose them</SelectItem>
                  {roles
                    .filter((other) => other.canSignIn)
                    .map((other) => (
                      <SelectItem key={other.id} value={other.id}>
                        {other.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        </div>
        <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton
            type="button"
            pending={pending}
            loadingLabel="Saving..."
            disabled={!valid}
            onClick={() => run(() => onSave({ ...draft, name: draft.name.trim(), description: draft.description.trim() }), "save the role")}
          >
            {role ? "Save changes" : "Save role"}
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function MoreMenu({ children }: { children: React.ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger type="button" className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="More actions">
        <IconDotsVertical />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="min-w-44">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
