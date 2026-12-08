import type { Metadata } from "next"

import { SetPasswordForm } from "@/components/auth/set-password-form"

export const metadata: Metadata = { title: "Set your password" }

// Where the emailed invite and password-reset links land.
export default function Page() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background p-4 sm:p-6">
      <div className="w-full max-w-sm">
        <SetPasswordForm />
      </div>
    </main>
  )
}
