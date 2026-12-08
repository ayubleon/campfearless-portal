"use client"

import * as React from "react"

import "./globals.css"

// The last-resort page: it replaces the whole portal when the frame around every screen (the layout, the sign-in code) crashes, where app/error.tsx
// can't help because it sits inside that frame. It has to bring its own <html> and <body>, and uses plain elements so nothing it depends on can fail too.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  React.useEffect(() => {
    console.error("The portal crashed:", error, error.digest ? `(reference ${error.digest})` : "")
  }, [error])

  return (
    <html lang="en">
      <body className="antialiased">
        <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
          <h1 className="text-base font-semibold">Something went wrong</h1>
          <p className="max-w-sm text-sm text-muted-foreground">Something went wrong on our end. Please try again.</p>
          <div className="flex gap-3">
            <a href="/dashboard" className="inline-flex h-8 items-center rounded-lg border bg-background px-2.5 text-sm font-medium hover:bg-muted">
              Go to dashboard
            </a>
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-8 items-center rounded-lg bg-primary px-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/80"
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  )
}
