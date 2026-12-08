import { Button } from "@/ui/button"

// What the portal shows while it signs a person in and reads their data, on every page including Log in. It sits in front of every page, so it can't use
// the sidebar or header (those need the signed-in person); it shows only the Mavuno M in a soft grey, centred, so the wait is calm and never a different
// outline from the page that follows, with the name under it: MAVUNO in the title font (Panton), CAMP FEARLESS light in the portal's normal font, because Panton comes in one heavy weight only. The three words are separate pieces with one fixed gap, not space characters: a space is a different width in each font, which made the gaps uneven. The M is the logo file used as a mask, so its colour comes from the theme and works in light and dark. The whole mark pulses softly (the same pulse the page skeletons use).
export function SessionLoading() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-background" aria-busy="true" aria-label="Loading the portal">
      <div className="animate-pulse flex flex-col items-center gap-6">
        <div
          className="size-28 bg-muted-foreground/40"
          style={{
            maskImage: "url(/mavuno-m-logo.png)",
            maskSize: "contain",
            maskRepeat: "no-repeat",
            maskPosition: "center",
            WebkitMaskImage: "url(/mavuno-m-logo.png)",
            WebkitMaskSize: "contain",
            WebkitMaskRepeat: "no-repeat",
            WebkitMaskPosition: "center",
          }}
        />
        <p className="flex gap-1.5 font-title text-base italic tracking-wide text-muted-foreground/40">
          <span className="font-bold">MAVUNO</span>
          <span className="font-sans font-light">CAMP</span>
          <span className="font-sans font-light">FEARLESS</span>
        </p>
      </div>
    </div>
  )
}

// Shown instead of the portal when the data couldn't be read after sign-in. Nothing else is shown, so no one works from a half-loaded or made-up screen.
export function SessionLoadFailed({ onRetry, onSignOut }: { onRetry: () => void; onSignOut: () => void }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center" role="alert">
      <h1 className="text-base font-semibold">We couldn't load the portal</h1>
      <p className="max-w-sm text-sm text-muted-foreground">Check your internet connection and try again. Nothing was changed.</p>
      <div className="flex gap-3">
        <Button variant="outline" onClick={onSignOut}>
          Log out
        </Button>
        <Button onClick={onRetry}>Try again</Button>
      </div>
    </main>
  )
}
