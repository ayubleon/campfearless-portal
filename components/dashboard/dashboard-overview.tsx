"use client"

import * as React from "react"
import Link from "next/link"
import { IconRefresh, IconSearch } from "@tabler/icons-react"
import { Button } from "@/ui/button"
import { cn } from "@/lib/utils"
import { EditionScope } from "@/components/common/edition-scope"
import { MilestoneCelebration } from "@/components/dashboard/milestone-celebration"
import { campRecord, runningCamps, type CampId } from "@/lib/camp-data"
import { rpcOk as rpcCall } from "@/lib/api"
import { liveMode } from "@/lib/supabase"
import { useLiveRoster } from "@/lib/use-live-roster"
import type { LiveRoster } from "@/lib/roster-live"
import { statsFor, type CampKey, type CampScope } from "@/lib/dashboard-stats"
import { currentEditionIds, editionLabel } from "@/lib/editions"
import { useSession } from "@/components/session/session-provider"
import { useRestrictedCamps } from "@/lib/use-restricted-camps"
import { EditCamperDialog, type EditDraft } from "@/components/people/edit-camper-dialog"
import { useRosterActions } from "@/lib/use-roster-actions"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card"
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/ui/tabs"
import { CancelRegistrationDialog, ContactDialog, ExitPermitDialog, UndoDialog } from "@/components/dashboard/roster-dialogs"
import { RestrictedRosterCard, RosterCard } from "@/components/dashboard/roster-card"
import { RestrictedCampsNotice } from "@/components/common/restricted-camps-notice"
import { CheckInDialog } from "@/components/dashboard/check-in-dialog"
import { PhonePrompt } from "@/components/dashboard/phone-prompt"
import { AttendanceDonutCard, GenderDonutCard } from "@/components/dashboard/dashboard-charts"
import { useDemoTribesVersion } from "@/lib/demo/demo-tribes"
import { useDemoMoveVersion } from "@/lib/demo/demo-move"
import { MoveToFacilitatorDialog } from "@/components/dashboard/move-to-facilitator-dialog"
import { ChangeFacilitatorTeamDialog } from "@/components/people/change-facilitator-team-dialog"
import { servingChoices } from "@/lib/change-facilitator-team"
import { useChangeFacilitatorTeam } from "@/lib/use-change-facilitator-team"
import { camperFee, type MoveDraft } from "@/lib/move-to-facilitator"
import { campers as camperRecords, facilitatorTeams } from "@/lib/records"
import { activeCampuses } from "@/lib/campuses"
import { buildCampers, type RosterCamper } from "@/lib/roster-camper"
import { closedCampIds } from "@/lib/camp-closing"
import { campStatesOf, editionStats, type Source } from "@/lib/dashboard-summary"
import { QuickSummary } from "@/components/dashboard/quick-summary-card"
import { ChartsFold } from "@/components/dashboard/charts-fold"
import { foldedByDefault } from "@/lib/dashboard-fold"

// With the database connected the roster is fetched first; the screen below then starts from it (its state is set up once from the roster).
export function DashboardOverview() {
  const { live, failed, refresh, refreshSoon } = useLiveRoster()
  // While the live data loads the page shows the same skeleton as the route's loading.tsx, so nothing flashes between the two.
  if (liveMode && !live)
    return failed ? (
      <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6">
        <p className="text-sm text-muted-foreground">Failed to load the dashboard. Something went wrong on our end. Please try again.</p>
      </main>
    ) : (
      <DashboardSkeleton />
    )
  return <DashboardView live={live} onRefresh={liveMode ? refresh : undefined} onChanged={liveMode ? refreshSoon : undefined} />
}

function DashboardView({ live, onRefresh, onChanged }: { live: LiveRoster | null; onRefresh?: () => Promise<void>; onChanged?: () => void }) {
  const [refreshing, setRefreshing] = React.useState(false)
  // Every change goes to the database, and the row shows it straight away; the roster is read again soon after so the charts and summary catch up.
  const rpcOk = React.useCallback(
    async (...args: Parameters<typeof rpcCall>) => {
      const answer = await rpcCall(...args)
      onChanged?.()
      return answer
    },
    [onChanged]
  )
  const { can, canSeeCamp, isSuperAdmin } = useSession()
  // When the edition runs only one camp, or the signed-in person has access to only one, there are no camp tabs: everything is that camp.
  const running = runningCamps().filter((camp) => canSeeCamp(camp))
  const [chosenCamp, setChosenCamp] = React.useState("all")
  // Switching camp redraws the whole dashboard. Marking it as a transition lets the tab itself change at once, and choosing on touch-down means a
  // phone does not wait on the redraw (or on the browser's tap-to-hover step) before reacting to the first touch.
  const setCampus = (camp: string) => React.startTransition(() => setChosenCamp(camp))
  const campus = running.length === 1 ? running[0].toLowerCase() : chosenCamp
  // A restricted camp's roster isn't sent to the screen at all (migration 0054): nobody but a Super admin can see its campers' details before camp day.
  const restrictedCamps = useRestrictedCamps(running)
  // Once every running camp is restricted, there is nothing else to show: not even a facilitator serving "Both" camps, who is otherwise
  // never restricted (there is no single camp day for them to wait for). The clean "granted on camp day" message replaces the table
  // entirely, instead of a banner over a table that would only ever show those "Both" rows.
  const allRestricted = restrictedCamps.length > 0 && restrictedCamps.length === running.length
  // The tabs scope the charts and the Quick summary as well as the roster.
  const scope: CampScope = campus === "all" ? "all" : (campus.toUpperCase() as CampKey)
  // The roster is the shared records plus what staff edited here. Edit camper updates the row (a prototype: it resets on refresh).
  // The demo places campers in tribes in the browser, so the roster is rebuilt when that changes.
  const demoTribesVersion = useDemoTribesVersion()
  const demoMoveVersion = useDemoMoveVersion()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the versions only say the sample records changed in place
  const baseCampers = React.useMemo(() => buildCampers(live), [live, demoTribesVersion, demoMoveVersion])
  const [edits, setEdits] = React.useState<Record<string, Partial<RosterCamper>>>({})
  const campers = React.useMemo(() => baseCampers.map((camper) => ({ ...camper, ...edits[camper.id] })), [baseCampers, edits])
  // A restricted camp's campers are left out of the roster, the check-in search and the edit dialog entirely: nobody but a Super
  // admin may see their details or act on them before camp day. A facilitator serving "Both" camps is never left out, unless every
  // running camp is restricted and there is nothing left to show at all.
  const visibleBaseCampers = React.useMemo(
    () => (allRestricted ? [] : baseCampers.filter((camper) => !restrictedCamps.includes(camper.camp as CampId))),
    [baseCampers, restrictedCamps, allRestricted]
  )
  const visibleCampers = React.useMemo(
    () => (allRestricted ? [] : campers.filter((camper) => !restrictedCamps.includes(camper.camp as CampId))),
    [campers, restrictedCamps, allRestricted]
  )
  // The dashboard is the live screen for the open edition. Past editions are read in Reports.
  const editionId = live ? (live.editionId ?? "") : (currentEditionIds[0] ?? "")
  const editionName = live ? (live.editionName ?? "") : editionLabel(editionId)
  const source = React.useMemo<Source>(
    () => ({
      ...(live ? { records: { campers: live.campers, facilitators: live.facilitators }, openIds: [editionId] } : {}),
      running: runningCamps(),
      closed: closedCampIds(),
    }),
    [live, editionId]
  )
  const stats = statsFor(scope, editionStats(editionId, source), campStatesOf(source))
  const [editCamper, setEditCamper] = React.useState<EditDraft | null>(null)
  const {
    pending,
    activeId,
    statusOf,
    exitPermitTimes,
    cancelledIds,
    exitPermitCamper,
    cancelling,
    setCancelling,
    moving,
    setMoving,
    confirmMove,
    contactOf,
    setContactOf,
    undoing,
    setUndoing,
    checkInSearch,
    setCheckInSearch,
    checkInOpen,
    setCheckInOpen,
    checkInMatches,
    checkInMatchTotal,
    checkInCloseMatches,
    openCheckIn,
    checkInRow,
    startExitPermit,
    closeExitPermit,
    confirmUndo,
    confirmCancel,
    issueExitPermit,
    phoneQuestionCampers,
    answerPhoneQuestion,
    cancelPhoneQuestion,
    hasPhone,
    togglePhone,
    phoneItemsOf,
    savePhoneItems,
  } = useRosterActions({ baseCampers: visibleBaseCampers, campers: visibleCampers, live, rpcOk })
  // The Check-in/out card shows to anyone who may do either.
  const canCheckInOrOut = can("check-in") || can("check-out")
  // Changing a facilitator's team and camp (Super admin only). The dashboard already reads the roster again after every database call.
  const { changing, setChanging, confirmChange, changePending } = useChangeFacilitatorTeam({ rpcOk })
  const editRecord = editCamper ? visibleCampers.find((camper) => camper.id === editCamper.id) : undefined
  const movingRecord = moving ? (live ? live.campers : camperRecords).find((camper) => camper.id === moving.id) : undefined
  // A facilitator can serve any running camp, or both when both run.
  const moveCampOptions: MoveDraft["serving"][] = running.length > 1 ? [...running, "Both"] : running
  return (
    <>
      <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6">
        <EditionScope>
          <CheckInDialog
            open={checkInOpen}
            search={checkInSearch}
            onSearch={setCheckInSearch}
            matches={checkInMatches}
            total={checkInMatchTotal}
            close={checkInCloseMatches}
            statusOf={statusOf}
            exitPermitTimes={exitPermitTimes}
            pending={pending}
            activeId={activeId}
            onCheckIn={checkInRow}
            onCheckOut={startExitPermit}
            onClose={() => setCheckInOpen(false)}
          />
          {phoneQuestionCampers.length > 0 && (
            <PhonePrompt
              key={phoneQuestionCampers.map(({ id }) => id).join()}
              campers={phoneQuestionCampers}
              pending={pending}
              onAnswer={answerPhoneQuestion}
              onCancel={cancelPhoneQuestion}
            />
          )}
          {/* Outside the fold, so the celebration still shows for someone who keeps the charts folded. */}
          <MilestoneCelebration total={statsFor("all", editionStats(editionId, source)).registered} editionId={editionId} />
          <ChartsFold
            foldedByDefault={foldedByDefault(can("check-in"), isSuperAdmin)}
            actions={
              onRefresh && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground"
                  disabled={refreshing}
                  aria-label="Refresh the dashboard"
                  onClick={() => {
                    setRefreshing(true)
                    void onRefresh().finally(() => setRefreshing(false))
                  }}
                >
                  <IconRefresh className={cn(refreshing && "animate-spin")} />
                </Button>
              )
            }
          >
            {running.length > 1 && (
              <div className="pb-4">
                <Tabs value={campus} onValueChange={setCampus} className="w-fit">
                  <TabsList>
                    <TabsTrigger value="all" onPointerDown={() => setCampus("all")}>
                      All camps
                    </TabsTrigger>
                    <TabsTrigger value="myf" onPointerDown={() => setCampus("myf")}>
                      {campRecord("MYF").label}
                    </TabsTrigger>
                    <TabsTrigger value="mya" onPointerDown={() => setCampus("mya")}>
                      {campRecord("MYA").label}
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            )}
            <section className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_0.9fr]">
              <AttendanceDonutCard stats={stats} />
              <GenderDonutCard stats={stats} />
              <div className="sm:col-span-2 xl:col-span-1">
                <QuickSummary scope={scope} editionId={editionId} editionName={editionName} source={source} />
              </div>
            </section>
          </ChartsFold>
          <>
            <section className={cn("grid gap-4", canCheckInOrOut && can("register") && "lg:grid-cols-2")}>
              {canCheckInOrOut && (
                <Card className="flex flex-col">
                  <CardHeader>
                    <CardTitle className="text-base">Check-in/out camper</CardTitle>
                    <CardDescription>Find a camper to check them in or out.</CardDescription>
                  </CardHeader>
                  <CardContent className="mt-auto">
                    <Button className="w-full" onClick={openCheckIn}>
                      <IconSearch />
                      Find camper
                    </Button>
                  </CardContent>
                </Card>
              )}
              {can("register") && (
                <Card className="flex flex-col">
                  <CardHeader>
                    <CardTitle className="text-base">Walk-in registration</CardTitle>
                    <CardDescription>Checked in automatically once they pay.</CardDescription>
                  </CardHeader>
                  <CardContent className="mt-auto">
                    <Button asChild className="w-full">
                      <Link href="/registration">Open walk-in registration form</Link>
                    </Button>
                  </CardContent>
                </Card>
              )}
            </section>
            {!allRestricted && (
              <RestrictedCampsNotice camps={restrictedCamps} message="Check-in, check-out, cancelling a registration and walk-ins are off for it until then." />
            )}
            {allRestricted ? (
              <RestrictedRosterCard camps={restrictedCamps} />
            ) : (
              <RosterCard
                campers={visibleCampers}
                cancelledIds={cancelledIds}
                camps={running.filter((camp) => !restrictedCamps.includes(camp))}
                statusOf={statusOf}
                exitPermitTimes={exitPermitTimes}
                pending={pending}
                activeId={activeId}
                hasPhone={hasPhone}
                onTogglePhone={togglePhone}
                phoneItemsOf={phoneItemsOf}
                onSavePhoneItems={savePhoneItems}
                onCheckIn={checkInRow}
                onStartExitPermit={startExitPermit}
                onContact={setContactOf}
                onCancelRegistration={setCancelling}
                onMove={setMoving}
                onChangeTeam={(person) => setChanging({ id: person.id, name: person.name, team: person.team, camp: person.camp })}
                onEdit={setEditCamper}
                onUndo={setUndoing}
              />
            )}
          </>
          <ContactDialog camper={contactOf} onClose={() => setContactOf(null)} />
          <UndoDialog
            request={undoing}
            exitPermitTime={undoing ? exitPermitTimes[undoing.camper.id] : undefined}
            pending={pending}
            onClose={() => setUndoing(null)}
            onConfirm={confirmUndo}
          />
          <CancelRegistrationDialog camper={cancelling} pending={pending} onClose={() => setCancelling(null)} onConfirm={confirmCancel} />
          <MoveToFacilitatorDialog
            camper={moving}
            carriedFee={movingRecord ? camperFee(movingRecord) : 0}
            teams={facilitatorTeams}
            campOptions={moveCampOptions}
            campuses={activeCampuses()}
            pending={pending}
            onClose={() => setMoving(null)}
            onConfirm={confirmMove}
          />
          <ChangeFacilitatorTeamDialog
            target={changing}
            teams={facilitatorTeams}
            campOptions={servingChoices(running, changing?.camp ?? "")}
            pending={changePending}
            onClose={() => setChanging(null)}
            onConfirm={confirmChange}
          />
          <EditCamperDialog
            draft={editCamper}
            subject={editRecord ? { role: editRecord.role, camp: editRecord.camp } : null}
            onClose={() => setEditCamper(null)}
            onSaved={(saved) =>
              setEdits((current) => ({
                ...current,
                [saved.id]: {
                  name: `${saved.firstName.trim()} ${saved.lastName.trim()}`,
                  age: Number(saved.age),
                  gender: saved.gender,
                  ageLine: `Age: ${Number(saved.age)} - ${saved.gender}`,
                  phone: saved.phone.trim(),
                  baptised: saved.baptized === "Yes",
                  medical: saved.medical && saved.medicalDetails.trim() ? saved.medicalDetails.trim() : "-",
                  contactFirstName: saved.contact.firstName.trim(),
                  contactLastName: saved.contact.lastName.trim(),
                  contactName: `${saved.contact.firstName.trim()} ${saved.contact.lastName.trim()}`,
                  contactPhone: saved.contact.phone.trim(),
                  contactRelationship: saved.contact.relationship,
                  ...(saved.serving !== "" && { camp: saved.serving }),
                },
              }))
            }
          />
          <ExitPermitDialog camperName={exitPermitCamper} pending={pending} onClose={closeExitPermit} onConfirm={issueExitPermit} />
        </EditionScope>
      </main>
    </>
  )
}
