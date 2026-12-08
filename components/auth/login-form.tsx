"use client"

import { useState } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { X } from "lucide-react"
import { toast } from "sonner"

import { isEmail } from "@/lib/validation"
import { LoadingButton } from "@/components/common/loading-button"
import { useSession } from "@/components/session/session-provider"
import { initialUsers } from "@/lib/staff"
import { supabase } from "@/lib/supabase"
import { ApiError } from "@/lib/api"
import { useAction } from "@/lib/use-action"
import { cn } from "@/lib/utils"
import { Button } from "@/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { Input } from "@/ui/input"
import { PasswordInput } from "@/components/auth/password-input"
import { turnstileSlowMessage, useTurnstile } from "@/lib/use-turnstile"
import { captchaOptions } from "@/lib/turnstile"

export function LoginForm({ className, ...props }: React.ComponentPropsWithoutRef<"form">) {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [resetOpen, setResetOpen] = useState(false)
  const [resetEmail, setResetEmail] = useState("")
  const resetValid = isEmail(resetEmail)
  const { pending: resetPending, run: runReset } = useAction()
  const { pending: loginPending, run: runLogin } = useAction()
  const [error, setError] = useState("")
  const loginCheck = useTurnstile()
  const resetCheck = useTurnstile()
  const { signInAs, signInWithPassword, live } = useSession()
  const sendReset = async () => {
    if (!resetValid) return
    if (live) {
      // Always the same answer, so addresses can't be guessed.
      if (
        !(await runReset(async () => {
          const token = await resetCheck.waitForToken()
          if (resetCheck.enabled && !token) throw new ApiError(turnstileSlowMessage)
          await supabase!.auth.resetPasswordForEmail(resetEmail.trim(), { redirectTo: `${window.location.origin}/set-password`, ...captchaOptions(token) })
        }, "send the reset link"))
      ) {
        resetCheck.reset()
        return
      }
      resetCheck.reset()
      setResetOpen(false)
      toast.success("Password reset link successfully sent")
      return
    }
    if (!(await runReset(() => undefined, "send the reset link"))) return
    setResetOpen(false)
    toast.success("Password reset link successfully sent")
  }

  // Demo sign-in: a sample staff email with any password. The real server checks the password and answers 401 when it is wrong.
  const logIn = async () => {
    setError("")
    if (live) {
      let message: string | null = null
      const done = await runLogin(async () => {
        const token = await loginCheck.waitForToken()
        message = loginCheck.enabled && !token ? turnstileSlowMessage : await signInWithPassword(email, password, token)
      }, "log in")
      loginCheck.reset()
      if (!done) return
      if (message) {
        setError(message)
        return
      }
      router.push("/dashboard")
      return
    }
    const person = initialUsers.find((user) => user.email.toLowerCase() === email.trim().toLowerCase())
    let message = ""
    const ok = await runLogin(() => {
      if (!person) message = "Invalid email or password."
      else if (person.status === "inactive") message = "This account is inactive. Ask your camp administrator."
      else if (person.status === "pending") message = "This account isn't set up yet. Open the invite in your email."
    }, "log in")
    if (!ok) return
    if (message) {
      setError(message)
      return
    }
    signInAs(person!.id)
    router.push("/dashboard")
  }

  return (
    <>
      <form
        className={cn("plain-buttons flex flex-col gap-6", className)}
        onSubmit={(event) => {
          event.preventDefault()
          void logIn()
        }}
        {...props}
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
          <h1 className="text-2xl font-bold">Log in to your account</h1>
          <p className="text-balance text-sm text-muted-foreground">Enter your email and password to open the camp portal.</p>
        </div>
        <div className="grid gap-4">
          <label className="flex flex-col gap-2 text-sm font-medium">
            Email
            <Input
              type="email"
              autoComplete="email"
              placeholder="name@mavuno.org"
              className="bg-input/50"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setError("")
              }}
              required
            />
          </label>
          {/* The label is only the word "Password", so a click on it goes to the field; "Forgot password?" is a separate button beside it. */}
          <div className="flex flex-col gap-2 text-sm font-medium">
            <span className="flex items-center">
              <label htmlFor="login-password">Password</label>
              <Button
                type="button"
                variant="link"
                className="ml-auto h-auto p-0 text-sm font-normal text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setResetEmail(email)
                  setResetOpen(true)
                }}
              >
                Forgot password?
              </Button>
            </span>
            <PasswordInput
              id="login-password"
              autoComplete="current-password"
              className="bg-input/50"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                setError("")
              }}
              required
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {live && loginCheck.widget}
          <LoadingButton type="submit" className="mt-2 w-full" pending={loginPending} loadingLabel="Logging in..." disabled={!email.trim() || !password}>
            Log in
          </LoadingButton>
          {!live && (
            <p className="text-xs text-muted-foreground">
              Demo: use john@mavuno.org (Super admin), sharon@mavuno.org (Lead registrar) or dennis@mavuno.org (Registrar) with any password.
            </p>
          )}
        </div>
        <p className="text-center text-sm text-muted-foreground">Don&apos;t have an account? Ask your camp administrator.</p>
      </form>
      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent showCloseButton={false} className="plain-buttons sm:max-w-lg">
          <DialogHeader className="relative space-y-1 text-left">
            <DialogTitle className="text-base font-bold leading-none tracking-tight">Reset your password</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              Enter your email and we'll send you a link to choose a new password.
            </DialogDescription>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close reset password"
              className="absolute right-0 top-0"
              onClick={() => setResetOpen(false)}
            >
              <X className="size-4" />
            </Button>
          </DialogHeader>
          <label className="flex flex-col gap-2 text-sm font-medium">
            Email
            <Input
              type="email"
              autoComplete="email"
              placeholder="name@mavuno.org"
              className="bg-input/50"
              value={resetEmail}
              onChange={(event) => setResetEmail(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") sendReset()
              }}
            />
          </label>
          {live && resetCheck.widget}
          <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
            <Button type="button" variant="outline" disabled={resetPending} onClick={() => setResetOpen(false)}>
              Cancel
            </Button>
            <LoadingButton type="button" pending={resetPending} loadingLabel="Sending..." disabled={!resetValid} onClick={sendReset}>
              Send reset link
            </LoadingButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
