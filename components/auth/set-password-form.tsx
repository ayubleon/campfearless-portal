"use client"

import * as React from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { LoadingButton } from "@/components/common/loading-button"
import { ApiError, expectOk, rpcCall, rpcOk } from "@/lib/api"
import { supabase } from "@/lib/supabase"
import { useAction } from "@/lib/use-action"
import { nameError, nameMaxChars, nameValid, phoneCharactersError, phoneCharactersValid, phoneError, phoneValid } from "@/lib/validation"
import { Input } from "@/ui/input"
import { PasswordInput } from "@/components/auth/password-input"

// An invited person (name, phone and a password) or someone who asked to reset their password (a password only). The emailed link signs
// them in for this page; the page then makes the password theirs.
export function SetPasswordForm() {
  const router = useRouter()
  const { pending, run } = useAction()
  const [state, setState] = React.useState<"checking" | "ready" | "none">(supabase ? "checking" : "none")
  const [invited, setInvited] = React.useState(false)
  const [first, setFirst] = React.useState("")
  const [last, setLast] = React.useState("")
  const [phone, setPhone] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [confirm, setConfirm] = React.useState("")
  const [error, setError] = React.useState("")

  React.useEffect(() => {
    if (!supabase) return
    // The link carries its tokens in the address; the client reads them and starts the session.
    const timer = window.setTimeout(async () => {
      const {
        data: { session },
      } = await supabase!.auth.getSession()
      if (!session) {
        setState("none")
        return
      }
      const { data } = await rpcCall("my_profile")
      setInvited(!data) // an active account has a profile; a pending invite doesn't yet
      setState("ready")
    }, 600)
    return () => window.clearTimeout(timer)
  }, [])

  const valid =
    password.length >= 8 &&
    password === confirm &&
    (!invited || (first.trim() !== "" && last.trim() !== "" && nameValid(first) && nameValid(last) && phoneValid(phone)))
  const save = async () => {
    setError("")
    const ok = await run(async () => {
      if (invited) {
        const { data, error: rpcError } = await rpcCall("activate_my_account", { first, last, phone })
        expectOk(data, rpcError)
      }
      const { error: passwordError } = await supabase!.auth.updateUser({ password })
      if (passwordError) throw new ApiError(passwordError.message)
      // Keeps the date Account shows as "Last changed". The password is already saved, so a failure here must not look like the reset failed.
      await rpcOk("note_password_changed", {}).catch(() => undefined)
    }, "set the password")
    if (!ok) return
    toast.success("Password successfully saved")
    router.push("/dashboard")
  }

  if (state === "checking") return <p className="text-center text-sm text-muted-foreground">Checking your link...</p>
  if (state === "none")
    return (
      <p className="text-center text-sm text-muted-foreground">
        This link has expired or was already used. Ask your camp administrator for a new invite, or use Forgot password on the login page.
      </p>
    )
  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault()
        if (valid) void save()
      }}
    >
      <div className="flex flex-col items-center space-y-1.5 text-center">
        {/* Black with the flame and FEARLESS in the brand orange; in dark mode the black turns white and the orange stays (same pair as the sidebar). */}
        <Image
          src="/camp-fearless-logo-color.svg"
          alt="Camp Fearless logo"
          width={300}
          height={300}
          priority
          unoptimized
          className="mb-4 h-16 w-auto dark:hidden"
        />
        <Image
          src="/camp-fearless-logo-color-dark.svg"
          alt=""
          aria-hidden="true"
          width={300}
          height={300}
          priority
          unoptimized
          className="mb-4 hidden h-16 w-auto dark:block"
        />
        <h1 className="text-2xl font-bold">{invited ? "Set up your account" : "Choose a new password"}</h1>
        <p className="text-balance text-sm text-muted-foreground">
          {invited ? "Confirm your details and choose a password." : "Choose a password of at least 8 characters."}
        </p>
      </div>
      <div className="grid gap-4">
        {invited && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-2 text-sm font-medium">
                First name
                <Input
                  className="bg-input/50"
                  maxLength={nameMaxChars}
                  aria-invalid={!nameValid(first) || undefined}
                  value={first}
                  onChange={(event) => setFirst(event.target.value)}
                />
                {!nameValid(first) && <span className="text-sm font-normal text-destructive">{nameError}</span>}
              </label>
              <label className="flex flex-col gap-2 text-sm font-medium">
                Last name
                <Input
                  className="bg-input/50"
                  maxLength={nameMaxChars}
                  aria-invalid={!nameValid(last) || undefined}
                  value={last}
                  onChange={(event) => setLast(event.target.value)}
                />
                {!nameValid(last) && <span className="text-sm font-normal text-destructive">{nameError}</span>}
              </label>
            </div>
            <label className="flex flex-col gap-2 text-sm font-medium">
              Phone number
              <Input inputMode="tel" className="bg-input/50 tabular-nums" value={phone} onChange={(event) => setPhone(event.target.value)} />
              {phone !== "" && !phoneValid(phone) && (
                <span className="text-sm font-normal text-destructive">{phoneCharactersValid(phone) ? phoneError : phoneCharactersError}</span>
              )}
            </label>
          </>
        )}
        <label className="flex flex-col gap-2 text-sm font-medium">
          Password
          <PasswordInput autoComplete="new-password" className="bg-input/50" value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium">
          Confirm password
          <PasswordInput autoComplete="new-password" className="bg-input/50" value={confirm} onChange={(event) => setConfirm(event.target.value)} />
          {confirm !== "" && confirm !== password && <span className="text-sm font-normal text-destructive">The passwords don&apos;t match.</span>}
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <LoadingButton type="submit" className="mt-2 w-full" pending={pending} loadingLabel="Saving..." disabled={!valid}>
          Save and continue
        </LoadingButton>
      </div>
    </form>
  )
}
