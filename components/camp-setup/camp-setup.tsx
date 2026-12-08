"use client"

import * as React from "react"
import { format } from "date-fns"
import { toast } from "sonner"

import { campDatesSet, campRecord, campRecords, setCampClosed, setCampRuns, type CampId } from "@/lib/camp-data"
import { currentUser, isSuperAdmin } from "@/lib/session"
import { ApiError, rpcOk } from "@/lib/api"
import { liveMode, supabase } from "@/lib/supabase"
import { LeaveGuard } from "@/components/common/leave-guard"
import { editionLabel, editions, facilitatorFeeOf, restrictUntilCampDayOf, setRestrictUntilCampDay } from "@/lib/editions"
import { portalStyles } from "@/lib/portal-style"
import { registrationLookSetting, setRegistrationLook, type RegistrationLook } from "@/lib/registration-look"
import { RegistrationLookPicker } from "@/components/camp-setup/registration-look-preview"
import { FieldSpec, formatMoney, ValueBox, SetupField, NumberField, InfoTip, SetupCard } from "@/components/camp-setup/setup-card"
import { EditionsCard } from "@/components/camp-setup/camp-editions"
import { WelcomePageCard } from "@/components/camp-setup/camp-setup-welcome"
import { initialWelcome } from "@/lib/welcome-content"
import { posterSetting, replacedPosterPath } from "@/lib/poster-image"
import { PosterCard } from "@/components/camp-setup/camp-setup-poster"
import { Button } from "@/ui/button"
import { Switch } from "@/ui/switch"
import { cn } from "@/lib/utils"
import { useTabSwap } from "@/lib/use-tab-swap"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/tabs"

import { Camp, CampCard, FacilitatorLinkSection, PauseOverlay } from "@/components/camp-setup/camp-card"

const initialCamps: Camp[] = campRecords

export function CampSetupScreen({ canEdit = true }: { canEdit?: boolean }) {
  const [camps, setCamps] = React.useState(initialCamps)
  const [editionId, setEditionId] = React.useState(campRecords[0].editionId)
  // The edition list lives outside this screen (closing or opening one changes it), so re-read it after every change.
  const [, refresh] = React.useReducer((count: number) => count + 1, 0)
  const closed = !editions.some((edition) => edition.open)
  const editable = canEdit && !closed
  const today = new Date()
  const running = camps.filter((camp) => camp.runs)
  const allEnded = !closed && running.length > 0 && running.every((camp) => camp.details.campEnd !== null && camp.details.campEnd < today)
  // One switch for the whole open edition: while on, only a Super admin can act in a camp before that camp's own camp day.
  const [restricted, setRestricted] = React.useState(() => restrictUntilCampDayOf(campRecords[0].editionId))
  const [welcome, setWelcome] = React.useState({
    settings: initialWelcome,
    lastSaved: liveMode ? { by: "", at: new Date(0) } : { by: "John Doe", at: new Date(2026, 9, 14, 16, 30) },
  })
  const [poster, setPoster] = React.useState({
    settings: { image: posterSetting.image },
    lastSaved: liveMode ? { by: "", at: new Date(0) } : { by: "John Doe", at: new Date(2026, 9, 15, 9, 40) },
  })
  const [dirty, setDirty] = React.useState<Record<string, boolean>>({})
  // After creating an edition the page is read again; it then opens on the Camp settings tab so the dates can be set.
  const [tab, setTab] = React.useState(() => {
    try {
      const stored = sessionStorage.getItem("camp-setup-tab")
      if (stored) {
        sessionStorage.removeItem("camp-setup-tab")
        return stored
      }
    } catch {}
    return "editions"
  })
  const [pauseNotice, setPauseNotice] = React.useState<CampId | null>(null)
  const unsaved = Object.keys(dirty).filter((key) => dirty[key])

  const dirtyHandlers = React.useMemo(
    () =>
      Object.fromEntries(
        ["Welcome page", "Camper poster", "MYF setup", "MYA setup", "General settings"].map((name) => [
          name,
          (value: boolean) => setDirty((current) => (current[name] === value ? current : { ...current, [name]: value })),
        ])
      ),
    []
  )
  const updateCamp = (id: CampId, patch: (camp: Camp) => Partial<Camp>) =>
    setCamps((current) => current.map((camp) => (camp.id === id ? { ...camp, ...patch(camp) } : camp)))

  // Closing checks everyone out at that camp, so the database goes first and the screens follow. Says whether it worked, for the dialog.
  const changeCampClosed = async (id: CampId, campClosed: boolean) => {
    try {
      if (liveMode) await rpcOk(campClosed ? "close_camp" : "reopen_camp", { camp: id })
    } catch (error) {
      toast.error(
        error instanceof ApiError ? error.message : `Failed to ${campClosed ? "close" : "reopen"} the camp. Something went wrong on our end. Please try again.`
      )
      return false
    }
    setCampClosed(id, campClosed)
    updateCamp(id, () => ({ campClosed }))
    toast.success(campClosed ? `${id} successfully closed` : `${id} successfully reopened`)
    return true
  }

  const noticeCamp = camps.find((camp) => camp.id === pauseNotice)

  const { shown, phase, ref: swapRef } = useTabSwap(tab)

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6">
      <Tabs value={tab} onValueChange={setTab} className="gap-4">
        <TabsList>
          <TabsTrigger className="w-full" value="editions">
            Editions
          </TabsTrigger>
          <TabsTrigger className="w-full" value="setup">
            Camp settings
          </TabsTrigger>
        </TabsList>

        <div ref={swapRef as React.Ref<HTMLDivElement>} data-swap={phase} className="flex flex-col gap-4">
          <TabsContent value="editions" forceMount className={cn(shown !== "editions" && "hidden")}>
            <EditionsCard
              canEdit={canEdit}
              onEditionsChange={refresh}
              onNewEdition={(id) => {
                setCamps(campRecords.map((record) => ({ ...record })))
                setEditionId(id)
                setRestricted(false)
                setPauseNotice(null)
                setTab("setup")
                refresh()
              }}
            />
          </TabsContent>

          {/* Kept mounted so a card with unsaved edits keeps them while someone looks at the editions. */}
          <TabsContent value="setup" forceMount className={cn("flex flex-col gap-4", shown !== "setup" && "hidden")}>
            {closed ? (
              <div className="flex flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                <p>
                  <strong className="text-foreground">{editionLabel(editionId)}</strong> is closed. Its settings are read-only and its records stay in Reports.
                  Create a new edition to set up the next camp.
                </p>
                <Button type="button" variant="outline" className="w-fit" onClick={() => setTab("editions")}>
                  Go to Editions
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Everything below applies to <strong className="text-foreground">{editionLabel(editionId)}</strong>, the open edition.
              </p>
            )}
            {allEnded && (
              <div className="flex flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                <p>
                  <strong className="text-foreground">{running.length > 1 ? "The camps have ended." : "This camp has ended."}</strong> Close the edition when
                  you&apos;re done.
                </p>
                <Button type="button" variant="outline" className="w-fit" onClick={() => setTab("editions")}>
                  Go to Editions
                </Button>
              </div>
            )}
            {!closed && camps.some((camp) => !campDatesSet(camp.details)) && (
              <p className="text-sm text-muted-foreground">Each camp needs its dates and a registration window before campers can sign up.</p>
            )}
            <WelcomePageCard
              saved={welcome.settings}
              lastSaved={welcome.lastSaved}
              canEdit={editable}
              onDirtyChange={dirtyHandlers["Welcome page"]}
              onSave={async (settings) => {
                if (liveMode) {
                  const lines = (value: string) =>
                    value
                      .split("\n")
                      .map((line) => line.trim())
                      .filter(Boolean)
                  for (const id of ["MYF", "MYA"] as const) {
                    const key = id.toLowerCase() as "myf" | "mya"
                    await rpcOk("save_welcome_content", {
                      camp: id,
                      description: settings[`${key}Description`].trim(),
                      image: settings[`${key}Image`],
                      bring: lines(settings[`${key}Bring`]),
                      expect: lines(settings[`${key}Expect`]),
                      know: lines(settings[`${key}Know`]),
                    })
                  }
                  Object.assign(initialWelcome, settings)
                }
                setWelcome({ settings, lastSaved: { by: currentUser.name, at: new Date() } })
              }}
            />
            <PosterCard
              saved={poster.settings}
              lastSaved={poster.lastSaved}
              canEdit={editable}
              onDirtyChange={dirtyHandlers["Camper poster"]}
              onSave={async (settings) => {
                if (liveMode) {
                  await rpcOk("save_poster_image", { image: settings.image })
                  // The poster it replaces is no longer used by anyone, so its file is removed from storage (only files this card uploaded; a failure here is harmless).
                  const old = replacedPosterPath(posterSetting.image, settings.image)
                  if (old) void supabase!.storage.from("camp-images").remove([old])
                  posterSetting.image = settings.image
                }
                setPoster({ settings, lastSaved: { by: currentUser.name, at: new Date() } })
              }}
            />
            {camps.map((camp) => (
              <CampCard
                key={`${editionId}-${camp.id}`}
                camp={camp}
                other={camps.find((item) => item.id !== camp.id)!}
                canEdit={editable}
                closed={closed}
                onDirtyChange={dirtyHandlers[`${camp.id} setup`]}
                onSave={async (details) => {
                  if (liveMode) {
                    const iso = (value: Date | null) => (value ? format(value, "yyyy-MM-dd") : null)
                    await rpcOk("save_camp_settings", {
                      camp: camp.id,
                      camp_start: iso(details.campStart),
                      camp_end: iso(details.campEnd),
                      camper_limit: details.camperLimit,
                      online_fee: details.onlineFee,
                      walk_in_fee: details.walkInFee,
                      opens: iso(details.opens),
                      closes: iso(details.closes),
                      closes_time: details.closesTime,
                    })
                    Object.assign(campRecord(camp.id), { details, lastSaved: { by: currentUser.name, at: new Date() } })
                  }
                  updateCamp(camp.id, () => ({ details, lastSaved: { by: currentUser.name, at: new Date() } }))
                }}
                onTogglePause={async () => {
                  const next = !camp.paused
                  if (liveMode) {
                    try {
                      await rpcOk("set_camp_paused", { camp: camp.id, paused: next })
                    } catch (error) {
                      toast.error(
                        error instanceof ApiError ? error.message : "Failed to change the registration link. Something went wrong on our end. Please try again."
                      )
                      return
                    }
                    campRecord(camp.id).paused = next
                  }
                  updateCamp(camp.id, () => ({ paused: next }))
                  setPauseNotice(camp.id)
                }}
                onCountdown={async (visible) => {
                  if (liveMode) {
                    try {
                      await rpcOk("set_camp_countdown", { camp: camp.id, visible })
                    } catch (error) {
                      toast.error(
                        error instanceof ApiError ? error.message : "Failed to change the closing countdown. Something went wrong on our end. Please try again."
                      )
                      return
                    }
                    campRecord(camp.id).showCountdown = visible
                  }
                  updateCamp(camp.id, () => ({ showCountdown: visible }))
                  toast.success(visible ? "Closing countdown successfully shown" : "Closing countdown successfully hidden")
                }}
                onCloseCamp={() => changeCampClosed(camp.id, true)}
                onReopenCamp={() => changeCampClosed(camp.id, false)}
                onRuns={async (runs) => {
                  if (liveMode) {
                    try {
                      await rpcOk("set_camp_runs", { camp: camp.id, runs })
                    } catch (error) {
                      toast.error(error instanceof ApiError ? error.message : "Failed to change the camp. Something went wrong on our end. Please try again.")
                      return
                    }
                  }
                  setCampRuns(camp.id, runs)
                  updateCamp(camp.id, () => ({ runs }))
                  toast.success(runs ? `${camp.id} successfully switched on` : `${camp.id} successfully switched off`)
                }}
              />
            ))}
            <GeneralSettingsCard
              editable={editable}
              restricted={restricted}
              onRestrictedChange={setRestricted}
              onDirtyChange={dirtyHandlers["General settings"]}
            />
          </TabsContent>
        </div>
      </Tabs>
      {noticeCamp && (
        <PauseOverlay
          key={`${noticeCamp.id}-${noticeCamp.paused}`}
          camp={noticeCamp}
          onUndo={async () => {
            // Undo puts the link back the way it was: the opposite of what the overlay is announcing. Set it outright, never "flip" it (in live mode
            // the shared camp record is changed first, so flipping afterwards would undo the change on screen only).
            const target = !noticeCamp.paused
            if (liveMode) {
              try {
                await rpcOk("set_camp_paused", { camp: noticeCamp.id, paused: target })
              } catch (error) {
                toast.error(error instanceof ApiError ? error.message : "Failed to undo. Something went wrong on our end. Please try again.")
                return
              }
              campRecord(noticeCamp.id).paused = target
            }
            updateCamp(noticeCamp.id, () => ({ paused: target }))
            setPauseNotice(null)
          }}
          onDone={() => setPauseNotice(null)}
        />
      )}
      <LeaveGuard active={unsaved.length > 0} unsaved={unsaved} />
    </main>
  )
}

// "General settings": everything that applies to the whole edition rather than to one camp (the facilitator fee and link, and the
// registration pages' look). Replaced the old per-camp "Shared settings" card.
type GeneralSettings = { facilitatorFee: number; registrationLook: RegistrationLook }

const lookName = (value: RegistrationLook) => portalStyles.find((style) => style.id === value)?.name ?? value

const generalFields: FieldSpec<GeneralSettings>[] = [
  { key: "facilitatorFee", label: "Facilitator registration", format: formatMoney },
  { key: "registrationLook", label: "Registration pages look", format: ((value: RegistrationLook) => lookName(value)) as (value: never) => string },
]

function GeneralSettingsCard({
  editable,
  restricted,
  onRestrictedChange,
  onDirtyChange,
}: {
  editable: boolean
  restricted: boolean
  onRestrictedChange: (restricted: boolean) => void
  onDirtyChange: (dirty: boolean) => void
}) {
  const [general, setGeneral] = React.useState<{ settings: GeneralSettings; lastSaved: { by: string; at: Date } }>({
    settings: { facilitatorFee: facilitatorFeeOf(campRecords[0].editionId), registrationLook: registrationLookSetting.look },
    lastSaved: liveMode ? { by: "", at: new Date(0) } : { by: "John Doe", at: new Date(2026, 9, 12, 11, 20) },
  })

  // The switch applies at once (it isn't part of the Save general settings review): the database first, then the screens that read it.
  const changeRestriction = async (next: boolean) => {
    if (liveMode) {
      try {
        await rpcOk("set_camp_day_restriction", { restricted: next })
      } catch (error) {
        toast.error(error instanceof ApiError ? error.message : "Failed to change the camp-day restriction. Something went wrong on our end. Please try again.")
        return
      }
    }
    const open = editions.find((edition) => edition.open)
    if (open) setRestrictUntilCampDay(open.id, next)
    onRestrictedChange(next)
    toast.success(next ? "Camp-day restriction successfully switched on" : "Camp-day restriction successfully switched off")
  }

  const saveGeneralSettings = async (settings: GeneralSettings) => {
    const lookChanged = settings.registrationLook !== general.settings.registrationLook
    if (liveMode) {
      await rpcOk("save_facilitator_fee", { fee: settings.facilitatorFee })
      const open = editions.find((edition) => edition.open)
      if (open) open.facilitatorFee = settings.facilitatorFee
      if (lookChanged) await rpcOk("save_registration_look", { look: settings.registrationLook })
    }
    if (lookChanged) setRegistrationLook(settings.registrationLook)
    setGeneral({ settings, lastSaved: { by: currentUser.name, at: new Date() } })
  }

  return (
    <SetupCard
      title="General settings"
      description="Fees and other settings that apply to both MYF and MYA."
      saved={general.settings}
      fields={generalFields}
      saveLabel="Save general settings"
      successMessage="General settings successfully saved"
      lastSaved={general.lastSaved}
      auditHref="/audit-log?camp=system&area=camp-setup"
      canEdit={editable}
      onDirtyChange={onDirtyChange}
      onSave={saveGeneralSettings}
      validate={() => true}
      warnings={(draft, saved) => [
        ...(draft.facilitatorFee !== saved.facilitatorFee
          ? ["This fee applies to both MYF and MYA. Facilitators already registered keep what they paid."]
          : []),
        ...(draft.registrationLook !== saved.registrationLook
          ? ["The welcome page and the registration pages pick up their new look within about a minute."]
          : []),
      ]}
    >
      {(settings, editing, update) => (
        <div className="flex flex-col gap-8">
          <div className="grid gap-x-10 gap-y-8 md:grid-cols-2 xl:grid-cols-3">
            <section className="flex min-w-0 flex-col gap-4">
              <h3 className="-mb-2 text-sm text-muted-foreground">Fees, full payment only</h3>
              <NumberField
                label="Facilitator registration"
                money
                value={settings.facilitatorFee}
                editing={editing}
                onChange={(facilitatorFee) => update({ facilitatorFee })}
              />
            </section>
            <FacilitatorLinkSection />
          </div>
          <div className="flex items-center gap-3">
            <Switch checked={restricted} disabled={!editable} aria-label="Restrict system actions until camp day" onCheckedChange={changeRestriction} />
            <span className="text-sm font-medium">Restrict system actions until camp day</span>
            <InfoTip label="What restricting system actions until camp day does">
              Until each camp's own camp start date, only a Super admin can check someone in or out, cancel a registration, or register a walk-in, for that
              camp. Applies to both MYF and MYA. Turn it on for the real camp and off for testing.
            </InfoTip>
          </div>
          {/* editing is always false here: a <label> (SetupField's other mode) would forward clicks meant for the picker's cards. */}
          <SetupField label="Registration pages look" editing={false}>
            {editing ? (
              <div className="flex flex-col gap-2">
                <RegistrationLookPicker
                  value={settings.registrationLook}
                  disabled={!isSuperAdmin()}
                  onChange={(registrationLook) => update({ registrationLook })}
                />
                {!isSuperAdmin() && <span className="text-sm font-normal text-muted-foreground">Only a Super admin can change this.</span>}
              </div>
            ) : (
              <span className="flex items-center gap-3">
                <ValueBox>{lookName(settings.registrationLook)}</ValueBox>
                <InfoTip label="What the registration pages look does">
                  How the public welcome page and registration pages (MYF, MYA and the facilitator page) are shaped: corners, control heights and input fills.
                  Colours never change. Only a Super admin can change this; saving reaches the public pages within about a minute.
                </InfoTip>
              </span>
            )}
          </SetupField>
        </div>
      )}
    </SetupCard>
  )
}
