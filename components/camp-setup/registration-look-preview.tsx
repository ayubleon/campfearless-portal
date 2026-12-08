"use client"

import { Check } from "lucide-react"

import { cn } from "@/lib/utils"
import { registrationLookOptions, type RegistrationLook } from "@/lib/registration-look"
import { Button } from "@/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card"
import { Checkbox } from "@/ui/checkbox"
import { Input } from "@/ui/input"

// A small sample of the real public registration page, built from the same pieces and the same class names as apps/welcome (components/registration-fields.tsx
// and payment-card.tsx), so what a Super admin sees here is what registrants get: white cards on the page's light grey, the labels above the fields, the
// chosen button filled. The portal's Card, Input and Button are the same files as the public site's, and the Card tokens (corners, shadow, ring) come from the
// look set on this preview. Colours are the public site's own and the pages are always light, whatever the portal's own theme is (force-light on the
// picker's outer grid, below). Decorative only (pointer-events-none): the whole sample is one click target, handled by RegistrationLookPicker below.
const sampleFee = "KES 2,000"
// The sample cards pack their padding in on a phone, where the picker sits inside several other boxes and would otherwise be left a narrow strip.
const sampleCardSpacing = "[--card-spacing:--spacing(3)] sm:[--card-spacing:--spacing(5)]"

function SampleField({ label }: { label: string }) {
  return (
    <label className="flex flex-col gap-2 text-sm font-medium">
      {label}
      <Input tabIndex={-1} readOnly />
    </label>
  )
}

// --background is set to the page grey on purpose: on the public site it is that grey, so the outlined buttons (Female) are grey there, while the force-light box this
// sits in would make them white.
function RegistrationPreview({ look }: { look: RegistrationLook }) {
  return (
    <div
      className="registration-buttons pointer-events-none flex flex-col gap-4 rounded-(--card-radius) bg-page p-2 [--background:var(--page)] sm:p-4"
      data-portal-style={look}
    >
      <Card className={sampleCardSpacing}>
        <CardHeader>
          <CardTitle className="text-base">Camper details</CardTitle>
          <CardDescription>Use the names on their legal documents.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-4">
            <SampleField label="First name" />
            <SampleField label="Last name" />
          </div>
          <div className="flex flex-col gap-2 text-sm font-medium">
            Gender
            <div className="flex gap-3">
              <Button type="button" tabIndex={-1} aria-pressed>
                Male
              </Button>
              <Button type="button" variant="outline" tabIndex={-1}>
                Female
              </Button>
            </div>
          </div>
          <div className="flex flex-col gap-1 rounded-[calc(var(--card-radius)-0.25rem)] border bg-muted/30 p-3 text-sm sm:p-4">
            <span className="flex items-start gap-2 font-medium">
              <Checkbox tabIndex={-1} className="mt-0.5 border-foreground/15 data-checked:border-transparent bg-card dark:bg-input/30" />
              Medical condition / Severe allergies
            </span>
            <span className="pl-6 text-muted-foreground">Check if this camper has acute health conditions requiring medical staff awareness.</span>
          </div>
        </CardContent>
      </Card>
      <Card className={sampleCardSpacing}>
        <CardHeader>
          <CardTitle className="text-base">Payment</CardTitle>
          <CardDescription>Pay via M-Pesa, then enter the code from the SMS.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="rounded-[calc(var(--card-radius)-0.25rem)] bg-muted/40 p-3 text-center sm:p-4">
            <div className="text-sm text-muted-foreground">Total amount due</div>
            <div className="py-1 text-xl font-bold tabular-nums text-camp-accent">{sampleFee}</div>
            <div className="text-sm tabular-nums text-muted-foreground">for 1 participant</div>
          </div>
          <Button type="button" tabIndex={-1} className="w-full">
            Complete registration
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

// The two looks on offer, each with its own preview, so a Super admin sees what they are choosing before they save (not an instant
// switch like the camp-day restriction: nothing here reaches the public pages until "Save general settings" is pressed). `disabled`
// is for everyone else: they can still edit the rest of General settings, just not this. force-light on the grid: the registration
// pages are always light, so the previews (and their titles and selection state) are too, whatever the portal's own theme is. The grid is a mid grey and each look
// is a white tile on it, so the two designs stand out from the box and from each other. The two previews sit
// side by side only when the box they are in is wide enough for both to stay readable (a container width, not the screen's: the sidebar and the
// settings card take much of a laptop screen), and stack otherwise.
export function RegistrationLookPicker({
  value,
  disabled,
  onChange,
}: {
  value: RegistrationLook
  disabled: boolean
  onChange: (look: RegistrationLook) => void
}) {
  return (
    <div className="force-light @container rounded-2xl">
      {/* The grey sits on this inner box: force-light sets its own white background on the outer one, which a utility class cannot override. */}
      <div className="grid gap-4 rounded-2xl bg-foreground/[0.07] p-1 sm:p-3 @3xl:grid-cols-2">
        {registrationLookOptions.map((style) => {
          const selected = style.id === value
          return (
            <div
              key={style.id}
              role="button"
              tabIndex={disabled ? -1 : 0}
              aria-pressed={selected}
              aria-disabled={disabled}
              aria-label={`Use the ${style.name} look for the registration pages`}
              onClick={() => !disabled && onChange(style.id)}
              onKeyDown={(event) => {
                if (!disabled && (event.key === "Enter" || event.key === " ")) {
                  event.preventDefault()
                  onChange(style.id)
                }
              }}
              className={cn(
                "flex flex-col gap-2 rounded-2xl border-2 bg-background p-2 text-left shadow-(--card-shadow) transition-colors sm:gap-3 sm:p-3",
                disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:border-muted-foreground/30",
                selected ? "border-primary" : "border-transparent"
              )}
            >
              <span className="flex items-center justify-between text-sm font-medium">
                {style.name}
                {selected && <Check className="size-4 text-primary" aria-hidden />}
              </span>
              <RegistrationPreview look={style.id} />
            </div>
          )
        })}
      </div>
    </div>
  )
}
