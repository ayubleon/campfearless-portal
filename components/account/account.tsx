"use client"

import { LoadingButton } from "@/components/common/loading-button"
import { useAction } from "@/lib/use-action"
import { nameError, nameMaxChars, nameValid, phoneCharactersError, phoneCharactersValid, phoneError, phoneValid, toTitleCase } from "@/lib/validation"
import * as React from "react"
import { useResetState } from "@/lib/use-reset-state"
import { Pencil, Trash2, X } from "lucide-react"
import { IconPencil } from "@tabler/icons-react"
import { toast } from "sonner"

import { currentUser } from "@/lib/session"
import { ApiError, rpcOk } from "@/lib/api"
import { mayHavePhoto } from "@/lib/profile-photo"
import { shortDate } from "@/lib/devices"
import { SettingRow } from "@/components/common/setting-row"
import { SignedInDevices } from "@/components/account/signed-in-devices"
import { useSession } from "@/components/session/session-provider"
import { liveMode, supabase } from "@/lib/supabase"
import { LeaveGuard } from "@/components/common/leave-guard"
import { Avatar, AvatarFallback, AvatarImage } from "@/ui/avatar"
import { Button } from "@/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/ui/dropdown-menu"
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from "@/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { Input } from "@/ui/input"
import { PasswordInput } from "@/components/auth/password-input"
import { turnstileSlowMessage, useTurnstile } from "@/lib/use-turnstile"
import { signInProblem } from "@/lib/sign-in-error"
import { captchaOptions } from "@/lib/turnstile"

const readOnlyField = "flex h-(--control-h) min-w-0 items-center rounded-(--control-radius) border bg-muted/20 px-2.5 text-sm font-normal"

type Profile = { firstName: string; lastName: string; phone: string }

export function AccountScreen() {
  const { can, photoUrl, changePhoto, removePhoto } = useSession()
  const fileInput = React.useRef<HTMLInputElement>(null)
  const photo = useAction()
  const photoAllowed = mayHavePhoto(can)
  const [saved, setSaved] = React.useState<Profile>({ firstName: currentUser.firstName, lastName: currentUser.lastName, phone: currentUser.phone })
  const [draft, setDraft] = React.useState<Profile | null>(null)
  const [reviewing, setReviewing] = React.useState(false)
  const [changingPassword, setChangingPassword] = React.useState(false)
  const [passwordChangedAt, setPasswordChangedAt] = React.useState(currentUser.passwordChangedAt)

  const editing = draft !== null
  const changes = draft
    ? ([
        draft.firstName.trim() !== saved.firstName ? { label: "First name", from: saved.firstName, to: draft.firstName.trim() } : null,
        draft.lastName.trim() !== saved.lastName ? { label: "Last name", from: saved.lastName, to: draft.lastName.trim() } : null,
        draft.phone.trim() !== saved.phone ? { label: "Phone", from: saved.phone || "-", to: draft.phone.trim() || "-" } : null,
      ].filter(Boolean) as { label: string; from: string; to: string }[])
    : []
  const firstNameError = !draft ? "" : draft.firstName.trim() === "" ? "Enter your first name." : !nameValid(draft.firstName) ? nameError : ""
  const lastNameError = !draft ? "" : draft.lastName.trim() === "" ? "Enter your last name." : !nameValid(draft.lastName) ? nameError : ""
  const phoneMessage = !draft || phoneValid(draft.phone.trim()) ? "" : phoneCharactersValid(draft.phone) ? phoneError : phoneCharactersError
  const valid = changes.length > 0 && !firstNameError && !lastNameError && !phoneMessage

  const { pending, run } = useAction()
  const pickPhoto = async (file: File | undefined) => {
    if (fileInput.current) fileInput.current.value = ""
    if (file && (await photo.run(() => changePhoto(file), "update your photo"))) toast.success("Profile photo successfully updated")
  }
  const fullName = `${saved.firstName} ${saved.lastName}`.trim()
  const initials =
    fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "U"
  const confirmSave = async () => {
    if (!draft) return
    if (
      !(await run(async () => {
        if (liveMode) await rpcOk("update_my_profile", { first: draft.firstName.trim(), last: draft.lastName.trim(), phone: draft.phone.trim() })
        Object.assign(currentUser, {
          firstName: draft.firstName.trim(),
          lastName: draft.lastName.trim(),
          name: `${draft.firstName.trim()} ${draft.lastName.trim()}`,
          phone: draft.phone.trim(),
        })
        setSaved({ firstName: draft.firstName.trim(), lastName: draft.lastName.trim(), phone: draft.phone.trim() })
      }, "update your profile"))
    )
      return
    setDraft(null)
    setReviewing(false)
    toast.success("Profile successfully updated")
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6">
      <div className="flex items-center gap-4 px-1 sm:gap-6">
        <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={(event) => void pickPhoto(event.target.files?.[0])} />
        {photoAllowed ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Change profile photo"
                disabled={photo.pending}
                className="relative rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
              >
                <Avatar className="size-24 sm:size-32">
                  {photoAllowed && photoUrl && <AvatarImage src={photoUrl} alt={`${fullName} profile photo`} />}
                  <AvatarFallback className="bg-muted text-2xl font-semibold text-muted-foreground sm:text-3xl">{initials}</AvatarFallback>
                </Avatar>
                <span
                  aria-hidden
                  className="absolute bottom-1 right-1 flex size-8 items-center justify-center rounded-full border bg-background text-foreground shadow-sm"
                >
                  <IconPencil className="size-4" />
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" sideOffset={6} className="min-w-40">
              <DropdownMenuItem onSelect={() => fileInput.current?.click()}>
                <Pencil />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!photoUrl}
                variant="destructive"
                onSelect={async () => {
                  if (await photo.run(() => removePhoto(), "remove your photo")) toast.success("Profile photo successfully removed")
                }}
              >
                <Trash2 />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Avatar className="size-24 sm:size-32">
            <AvatarFallback className="bg-muted text-2xl font-semibold text-muted-foreground sm:text-3xl">{initials}</AvatarFallback>
          </Avatar>
        )}
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="truncate text-base font-bold">{fullName}</h2>
          <p className="truncate text-sm text-muted-foreground">{currentUser.email}</p>
          <p className="truncate text-sm text-muted-foreground">{currentUser.role}</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Profile</CardTitle>
          {!editing && (
            <CardAction>
              <Button onClick={() => setDraft({ ...saved })}>
                <IconPencil />
                Edit
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-4">
            {editing && draft ? (
              <>
                <label className="flex flex-col gap-2 text-sm font-medium">
                  First name
                  <Input
                    className="bg-input/50"
                    autoComplete="given-name"
                    aria-invalid={!!firstNameError || undefined}
                    value={draft.firstName}
                    onChange={(event) => setDraft({ ...draft, firstName: event.target.value.slice(0, nameMaxChars) })}
                    onBlur={(event) => setDraft({ ...draft, firstName: toTitleCase(event.target.value) })}
                  />
                  {firstNameError && <p className="text-sm font-normal text-destructive">{firstNameError}</p>}
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                  Last name
                  <Input
                    className="bg-input/50"
                    autoComplete="family-name"
                    aria-invalid={!!lastNameError || undefined}
                    value={draft.lastName}
                    onChange={(event) => setDraft({ ...draft, lastName: event.target.value.slice(0, nameMaxChars) })}
                    onBlur={(event) => setDraft({ ...draft, lastName: toTitleCase(event.target.value) })}
                  />
                  {lastNameError && <p className="text-sm font-normal text-destructive">{lastNameError}</p>}
                </label>
                <label className="col-span-2 flex flex-col gap-2 text-sm font-medium sm:col-span-1">
                  Phone
                  <Input
                    className="bg-input/50 tabular-nums"
                    inputMode="tel"
                    autoComplete="tel"
                    value={draft.phone}
                    onChange={(event) => setDraft({ ...draft, phone: event.target.value })}
                  />
                  {phoneMessage && <p className="text-sm font-normal text-destructive">{phoneMessage}</p>}
                </label>
                <div className="col-span-2 flex flex-col gap-2 text-sm font-medium sm:col-span-1">
                  Email<div className={`${readOnlyField} text-muted-foreground`}>{currentUser.email}</div>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-col gap-2 text-sm font-medium">
                  First name<div className={readOnlyField}>{saved.firstName}</div>
                </div>
                <div className="flex flex-col gap-2 text-sm font-medium">
                  Last name<div className={readOnlyField}>{saved.lastName}</div>
                </div>
                <div className="col-span-2 flex flex-col gap-2 text-sm font-medium sm:col-span-1">
                  Phone<div className={`${readOnlyField} tabular-nums`}>{saved.phone || "-"}</div>
                </div>
                <div className="col-span-2 flex flex-col gap-2 text-sm font-medium sm:col-span-1">
                  Email<div className={`${readOnlyField} text-muted-foreground`}>{currentUser.email}</div>
                </div>
              </>
            )}
          </div>
          <p className="text-sm text-muted-foreground">Your email and role are set by a Super admin.</p>
        </CardContent>
        {editing && (
          <CardFooter className="justify-end gap-3">
            <Button variant="outline" onClick={() => setDraft(null)}>
              Cancel
            </Button>
            <Button disabled={!valid} onClick={() => setReviewing(true)}>
              Save profile
            </Button>
          </CardFooter>
        )}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account settings</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col">
          <SettingRow title="Password" description={passwordHint(passwordChangedAt)}>
            <Button variant="outline" onClick={() => setChangingPassword(true)}>
              Change password
            </Button>
          </SettingRow>
        </CardContent>
      </Card>

      <SignedInDevices />

      <Dialog open={reviewing} onOpenChange={setReviewing}>
        <DialogContent showCloseButton={false} className="sm:max-w-lg">
          <DialogHeader className="relative space-y-1 text-left">
            <DialogTitle className="text-base font-bold leading-none tracking-tight">Review profile changes</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">Check these changes before you save them.</DialogDescription>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close review dialog"
              className="absolute right-0 top-0"
              onClick={() => setReviewing(false)}
            >
              <X className="size-4" />
            </Button>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            {changes.map((change) => (
              <div key={change.label} className="rounded-2xl border bg-muted/20 px-4 py-3">
                <div className="text-sm text-muted-foreground">{change.label}</div>
                <div className="text-sm text-muted-foreground">
                  {change.from} → <strong className="text-foreground">{change.to}</strong>
                </div>
              </div>
            ))}
          </div>
          <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
            <Button variant="outline" disabled={pending} onClick={() => setReviewing(false)}>
              Cancel
            </Button>
            <LoadingButton pending={pending} loadingLabel="Saving..." onClick={confirmSave}>
              Save changes
            </LoadingButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <LeaveGuard active={editing && changes.length > 0} unsaved={["Profile"]} />
      <PasswordDialog
        open={changingPassword}
        onOpenChange={setChangingPassword}
        onChanged={() => {
          const now = new Date().toISOString()
          currentUser.passwordChangedAt = now
          setPasswordChangedAt(now)
        }}
      />
    </main>
  )
}

// Only the person sees when they last changed their password (migration 0095); it is not in the audit log.
const passwordHint = (changedAt: string | null) => (changedAt ? `Last changed ${shortDate(new Date(changedAt), new Date())}.` : "")

function PasswordDialog({ open, onOpenChange, onChanged }: { open: boolean; onOpenChange: (open: boolean) => void; onChanged: () => void }) {
  const [current, setCurrent] = useResetState("", open)
  const [next, setNext] = useResetState("", open)
  const [confirm, setConfirm] = useResetState("", open)

  const nextError =
    next !== "" && next.length < 8 ? "Use at least 8 characters." : next !== "" && next === current ? "Choose a password different from your current one." : ""
  const confirmError = confirm !== "" && confirm !== next ? "The passwords don't match." : ""
  const valid = current !== "" && next.length >= 8 && next !== current && confirm === next

  const { pending, run } = useAction()
  const check = useTurnstile()
  const submit = async () => {
    if (
      !(await run(async () => {
        if (liveMode) {
          // The current password is checked by signing in with it, then the new one is set.
          const token = await check.waitForToken()
          if (check.enabled && !token) throw new ApiError(turnstileSlowMessage)
          const { error: wrong } = await supabase!.auth.signInWithPassword({ email: currentUser.email, password: current, options: captchaOptions(token) })
          check.reset()
          if (wrong) throw new ApiError(signInProblem(wrong, "The current password is wrong."))
          const { error: failed } = await supabase!.auth.updateUser({ password: next })
          if (failed) throw new ApiError(failed.message)
          await rpcOk("note_password_changed", {})
        }
      }, "change your password"))
    )
      return
    onChanged()
    onOpenChange(false)
    toast.success("Password successfully changed")
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="gap-4 p-4 sm:max-w-lg sm:p-6">
        <DialogHeader className="relative space-y-1 text-left">
          <DialogTitle className="text-base font-bold leading-none tracking-tight">Change password</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Enter your current password, then choose a new one you don't use anywhere else.
          </DialogDescription>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Close change password"
            className="absolute right-0 top-0"
            onClick={() => onOpenChange(false)}
          >
            <X className="size-4" />
          </Button>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Current password
            <PasswordInput autoComplete="current-password" className="bg-input/50" value={current} onChange={(event) => setCurrent(event.target.value)} />
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            New password
            <PasswordInput autoComplete="new-password" className="bg-input/50" value={next} onChange={(event) => setNext(event.target.value)} />
            {nextError && <p className="text-sm font-normal text-destructive">{nextError}</p>}
          </label>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Confirm new password
            <PasswordInput autoComplete="new-password" className="bg-input/50" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
            {confirmError && <p className="text-sm font-normal text-destructive">{confirmError}</p>}
          </label>
        </div>
        {liveMode && check.widget}
        <DialogFooter className="-mx-4 -mb-4 mt-4 shrink-0 flex-row justify-end gap-3 px-4 py-4 sm:-mx-6 sm:-mb-6 sm:mt-6 sm:px-6">
          <Button variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <LoadingButton pending={pending} loadingLabel="Changing..." disabled={!valid} onClick={submit}>
            Change password
          </LoadingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
