"use client"

import * as React from "react"
import { useResetState } from "@/lib/use-reset-state"
import Image from "next/image"
import { IconArrowRight, IconCalendar, IconCheck } from "@tabler/icons-react"
import { X } from "lucide-react"

import type { CampId } from "@/lib/camp-data"
import { welcomeCardShadow } from "@/lib/card-shadow"
import { ClosingClock } from "@/components/camp-setup/closing-clock"
import { registrationLookSetting } from "@/lib/registration-look"
import { cn } from "@/lib/utils"
import { Badge } from "@/ui/badge"
import { Button } from "@/ui/button"
import { Card, CardContent } from "@/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/tabs"

// A copy of the public welcome page's camp card and requirements dialog (the page lives in its own project),
// drawn from what is typed in the Welcome page card so staff can check it before saving.
export type PreviewCamp = {
  id: CampId
  label: string
  name: string
  ageLabel: string
  description: string
  image: string
  dates: string
  fee: string
  register: { open: boolean; label: string }
  closing: string | null // the closing countdown line, when it should show
  closingUrgent: boolean // the last three days: the line turns red
  bring: string[]
  expect: string[]
  know: string[]
}

const cardBringCount = 3

function Section({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-muted-foreground marker:text-foreground/40">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  )
}

function PreviewCard({ camp, onSeeList, reserveHint }: { camp: PreviewCamp; onSeeList: (id: CampId) => void; reserveHint: boolean }) {
  return (
    <Card className={cn("min-w-0 gap-0 overflow-hidden p-0", welcomeCardShadow)}>
      <div className="relative aspect-[16/9] bg-muted">
        <Image
          src={camp.image}
          alt={`${camp.id} camp image`}
          fill
          sizes="(min-width: 768px) 400px, 100vw"
          unoptimized
          loading="eager"
          className="object-cover"
        />
      </div>
      <CardContent className="flex flex-1 flex-col gap-4 p-4 sm:p-6">
        <div className="flex flex-col gap-2">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-lg font-bold leading-tight">{camp.name}</h2>
            <Badge className="h-6 shrink-0 whitespace-nowrap border-transparent bg-camp-accent px-2.5 text-xs font-semibold text-camp-accent-foreground">
              {camp.ageLabel}
            </Badge>
          </div>
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums">
            <IconCalendar className="size-4 text-muted-foreground" />
            {camp.dates}
          </p>
          <p className="text-sm text-muted-foreground">{camp.description}</p>
        </div>
        <div className="flex flex-col gap-3 rounded-2xl bg-input/40 px-4 py-3 shadow-xs ring-1 ring-foreground/5 dark:ring-foreground/10">
          <h3 className="text-sm font-semibold">What to bring</h3>
          <ul className="flex flex-col gap-1.5">
            {camp.bring.slice(0, cardBringCount).map((item) => (
              <li key={item} className="flex items-start gap-2 text-sm text-foreground">
                <IconCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                {item}
              </li>
            ))}
          </ul>
          <Button
            type="button"
            variant="outline"
            className="group h-8 w-full justify-between bg-card px-2.5 text-sm hover:border-foreground/30 hover:bg-card dark:hover:bg-input/50"
            onClick={() => onSeeList(camp.id)}
          >
            See the full list ({camp.bring.length} items)
            <IconArrowRight className="transition-transform group-hover:translate-x-0.5" />
          </Button>
        </div>
        {camp.closing ? (
          <p className={cn("text-center text-sm font-semibold text-balance", camp.closingUrgent ? "text-destructive" : "text-warning")}>
            <ClosingClock className="mr-1.5 inline-block size-5 align-[-0.3rem]" />
            <span className={cn("camp-text-shimmer", camp.closingUrgent ? "[--ts:var(--destructive)]" : "[--ts:var(--warning)]")}>{camp.closing}</span>
          </p>
        ) : (
          reserveHint && <span aria-hidden className="hidden h-5 md:block" />
        )}
        <div className="-mx-4 -mb-4 mt-auto flex flex-col gap-3 border-t bg-muted/50 p-4 sm:-mx-6 sm:-mb-6 sm:px-6">
          <div className="flex items-center justify-between gap-4 text-sm">
            <span className="text-muted-foreground">Registration fee</span>
            <strong className="text-lg font-bold tabular-nums">{camp.fee}</strong>
          </div>
          <Button type="button" size="lg" disabled={!camp.register.open} className="w-full">
            {camp.register.label}
            {camp.register.open && <IconArrowRight />}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export function WelcomePreviewDialog({ open, camps, onClose }: { open: boolean; camps: PreviewCamp[]; onClose: () => void }) {
  const [view, setView] = useResetState("cards", open)
  const [camp, setCamp] = React.useState<CampId>("MYF")

  const seeList = (id: CampId) => {
    setCamp(id)
    setView("requirements")
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] grid-cols-1 grid-rows-[auto_minmax(0,1fr)] gap-4 p-4 sm:max-w-[min(56rem,calc(100%-2rem))] sm:p-6"
      >
        <DialogHeader className="relative space-y-1 pr-10 text-left">
          <DialogTitle className="text-base font-bold leading-none tracking-tight">Preview welcome page</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">How campers will see it. The live page only changes when you save.</DialogDescription>
          <Button type="button" variant="ghost" size="icon" aria-label="Close preview" className="absolute right-0 top-0" onClick={onClose}>
            <X className="size-4" />
          </Button>
        </DialogHeader>
        <div className="flex min-h-0 min-w-0 flex-col">
          <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-1 sm:-mx-6 sm:px-6">
            <Tabs value={view} onValueChange={setView} className="w-fit">
              <TabsList>
                <TabsTrigger className="w-full" value="cards">
                  Camp cards
                </TabsTrigger>
                <TabsTrigger className="w-full" value="requirements">
                  Requirements
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <p className="text-sm text-muted-foreground">
              Names, dates, fees and registration status come from each camp&apos;s setup. Only the first {cardBringCount} items under What to bring show on the
              card.
            </p>
            {/* Drawn in the registration pages' own look (Classic or Soft, General settings), not the portal's Appearance, and with the public
                site's plain black buttons (registration-buttons), never the colour chosen under Appearance. */}
            <div
              className="force-light registration-buttons flex flex-col gap-4 rounded-2xl bg-muted/40 p-4 sm:p-6"
              data-portal-style={registrationLookSetting.look}
              aria-label="Preview of the welcome page"
            >
              {view === "cards" ? (
                <div className="grid gap-4 md:grid-cols-2 md:gap-5">
                  {camps.map((item) => (
                    <PreviewCard key={item.id} camp={item} onSeeList={seeList} reserveHint={camps.some((other) => !!other.closing)} />
                  ))}
                </div>
              ) : (
                // The camp requirements pop-up as campers see it: title, one line, a full-width camp tab pair, the three lists, and Close with the Register button.
                <div className="mx-auto flex w-full max-w-xl flex-col gap-4 rounded-3xl bg-popover p-4 text-popover-foreground shadow-xl ring-1 ring-foreground/5 sm:p-6">
                  <div className="flex flex-col gap-1">
                    <h3 className="text-base font-bold leading-none tracking-tight">Camp requirements</h3>
                    <p className="text-sm text-muted-foreground">What to bring, what to expect and what to know before you come.</p>
                  </div>
                  <Tabs value={camp} onValueChange={(value) => setCamp(value as CampId)} className="flex flex-col gap-4">
                    <TabsList className={cn("grid w-full max-w-md", camps.length > 1 ? "grid-cols-2" : "grid-cols-1")}>
                      {camps.map((item) => (
                        <TabsTrigger key={item.id} className="w-full" value={item.id}>
                          {item.label}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                    {camps.map((item) => (
                      <TabsContent key={item.id} value={item.id} className="flex flex-col gap-5">
                        <p className="text-sm text-muted-foreground">
                          <strong className="text-foreground">{item.name}</strong> runs {item.dates}.
                        </p>
                        <Section title="What to bring" items={item.bring} />
                        <Section title="What to expect" items={item.expect} />
                        <Section title="Good to know" items={item.know} />
                        <div className="-mx-4 -mb-4 mt-1 flex justify-end gap-3 rounded-b-3xl border-t bg-muted/50 p-4 sm:-mx-6 sm:-mb-6 sm:px-6">
                          <Button type="button" variant="outline" onClick={() => setView("cards")}>
                            Close
                          </Button>
                          <Button type="button" disabled={!item.register.open}>
                            {item.register.label}
                          </Button>
                        </div>
                      </TabsContent>
                    ))}
                  </Tabs>
                </div>
              )}
            </div>
          </div>
          <DialogFooter className="-mx-4 -mb-4 mt-4 shrink-0 flex-row justify-end gap-3 px-4 py-4 sm:-mx-6 sm:-mb-6 sm:mt-6 sm:px-6">
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
