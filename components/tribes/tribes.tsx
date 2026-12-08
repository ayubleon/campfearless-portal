"use client"

import * as React from "react"
import { IconCircleCheck, IconPencil, IconUsersGroup } from "@tabler/icons-react"

import { EditionScope } from "@/components/common/edition-scope"
import { useSession } from "@/components/session/session-provider"
import { balanceSentence, TribeCards } from "@/components/tribes/tribe-cards"
import { allTribesFilter, noTribeFilter, TribeMembers } from "@/components/tribes/tribe-members"
import { TagSwapCard } from "@/components/tribes/tag-swap-card"
import { TribePlanDialog } from "@/components/tribes/tribe-plan-dialog"
import { TribeRemoveDialog } from "@/components/tribes/tribe-remove-dialog"
import { TribesEditDialog, TribesFirstSetup } from "@/components/tribes/tribes-setup"
import { RestrictedTableMessage } from "@/components/common/restricted-camps-notice"
import { campRecord, runningCamps } from "@/lib/camp-data"
import { loadTribes } from "@/lib/tribes-data"
import { useRestrictedCamps } from "@/lib/use-restricted-camps"
import type { CampTribes, TribesState, TribeStanding } from "@/lib/tribes"
import { cn } from "@/lib/utils"
import { Button } from "@/ui/button"
import { useTabSwap } from "@/lib/use-tab-swap"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/tabs"

// What the admin most needs to know first: who is still waiting for a tribe, or that everyone has one.
function waitingSentence(waiting: number) {
  if (waiting === 0)
    return { title: "Everyone is in a tribe", detail: "New campers are placed in a tribe as they register, and the tribes even themselves out." }
  return { title: `${waiting} ${waiting === 1 ? "camper isn't" : "campers aren't"} in a tribe yet`, detail: "Rebalance now to place them." }
}

// One camp's tribes on a single page: where things stand and the one thing to do next, the tribes themselves, then the campers in them.
function CampTribesView({ camp, reload }: { camp: CampTribes; reload: () => Promise<void> }) {
  const { can, refreshData } = useSession()
  const canManage = can("manage-tribes")
  const [planning, setPlanning] = React.useState(false)
  const [editing, setEditing] = React.useState(false)
  const [removing, setRemoving] = React.useState<TribeStanding | null>(null)
  const [chosenFilter, setFilter] = React.useState(allTribesFilter)
  // Placing or moving campers changes their records too, so the lists of campers are read again along with the tribes.
  const reloadWithRecords = async () => {
    await refreshData(["records"])
    await reload()
  }

  // A filter on a tribe that has since been removed shows everyone again, instead of an empty list.
  const filter =
    chosenFilter === allTribesFilter || chosenFilter === noTribeFilter || camp.tribes.some((tribe) => tribe.id === chosenFilter)
      ? chosenFilter
      : allTribesFilter

  if (camp.tribes.length === 0) {
    return canManage ? (
      <TribesFirstSetup camp={camp} onSaved={reload} />
    ) : (
      <p className="text-sm text-muted-foreground">{camp.camp} has no tribes yet. Someone who manages tribes needs to set them up.</p>
    )
  }

  const waiting = camp.unassignedGirls + camp.unassignedBoys
  const status = waitingSentence(waiting)
  const balance = balanceSentence(camp.tribes)
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold">{status.title}</h2>
          <p className="text-sm text-muted-foreground">{status.detail}</p>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setEditing(true)}>
              <IconPencil />
              Edit tribes
            </Button>
            <Button type="button" variant={waiting > 0 ? "default" : "outline"} onClick={() => setPlanning(true)}>
              <IconUsersGroup />
              Rebalance now
            </Button>
          </div>
        )}
      </div>

      {camp.removals.map((note) => (
        <TagSwapCard key={note.id} note={note} canManage={canManage} onChanged={reloadWithRecords} />
      ))}

      <div className="flex flex-col gap-3">
        <TribeCards
          tribes={camp.tribes}
          selectedId={camp.tribes.some((tribe) => tribe.id === filter) ? filter : null}
          onSelect={(id) => setFilter(id ?? allTribesFilter)}
        />
        <p className={cn("flex items-center gap-1.5 text-sm", balance.even ? "text-muted-foreground" : "text-warning")}>
          {balance.even && <IconCircleCheck className="size-4" />}
          {balance.text}
        </p>
      </div>

      <TribeMembers camp={camp.camp} tribes={camp.tribes} filter={filter} onFilter={setFilter} onMoved={reloadWithRecords} />

      {canManage && <TribePlanDialog camp={camp} open={planning} onOpenChange={setPlanning} onApplied={reloadWithRecords} />}
      {canManage && <TribesEditDialog camp={camp} open={editing} onOpenChange={setEditing} onSaved={reloadWithRecords} onRemove={setRemoving} />}
      {canManage && (
        <TribeRemoveDialog
          tribe={removing}
          onOpenChange={(open) => {
            if (!open) setRemoving(null)
          }}
          onRemoved={reloadWithRecords}
        />
      )}
    </div>
  )
}

export function TribesScreen() {
  const { canSeeCamp } = useSession()
  const [state, setState] = React.useState<TribesState | null>(null)
  const [failed, setFailed] = React.useState(false)
  const reload = React.useCallback(
    () =>
      loadTribes()
        .then((loaded) => {
          setState(loaded)
          setFailed(false)
        })
        .catch(() => setFailed(true)),
    []
  )
  React.useEffect(() => {
    void reload()
  }, [reload])

  // The tabs follow the system's camp order (MYF, then MYA), not the order the database lists them in: tribes_state sorts by camp id, which puts MYA first.
  // A camp still waiting for its own camp day keeps its tab but shows only the countdown: the server sends nothing about it (migration 0066).
  const seenCamps = runningCamps().filter((id) => canSeeCamp(id))
  const restrictedCamps = useRestrictedCamps(seenCamps)
  const tabs = (state === null ? [] : seenCamps).flatMap((id) => {
    const camp = state?.camps.find((candidate) => candidate.camp === id) ?? null
    return restrictedCamps.includes(id) || camp ? [{ id, camp }] : []
  })
  // Until a tab is chosen the first camp is the open one.
  const [chosenTab, setChosenTab] = React.useState("")
  const activeTab = tabs.some((tab) => tab.id === chosenTab) ? chosenTab : (tabs[0]?.id ?? "")
  const { shown, phase, ref: swapRef } = useTabSwap(activeTab)

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6">
      <EditionScope>
        {failed && (
          <p role="alert" className="text-sm text-muted-foreground">
            Couldn't load the tribes.{" "}
            <Button type="button" variant="link" className="h-auto p-0 text-sm" onClick={() => void reload()}>
              Try again
            </Button>
          </p>
        )}
        {state === null && !failed && <p className="text-sm text-muted-foreground">Loading the tribes...</p>}
        {state !== null && tabs.length === 0 && <p className="text-sm text-muted-foreground">There is no camp you can see tribes for.</p>}
        {tabs.length > 0 && (
          <Tabs value={activeTab} onValueChange={setChosenTab} className="gap-6">
            {tabs.length > 1 && (
              <TabsList>
                {tabs.map((tab) => (
                  <TabsTrigger key={tab.id} className="w-full" value={tab.id}>
                    {campRecord(tab.id).label}
                  </TabsTrigger>
                ))}
              </TabsList>
            )}
            <div ref={swapRef as React.Ref<HTMLDivElement>} data-swap={phase}>
              {tabs
                .filter((tab) => tab.id === shown)
                .map((tab) => (
                  <TabsContent key={tab.id} value={tab.id} forceMount>
                    {restrictedCamps.includes(tab.id) ? (
                      <div className="rounded-2xl border bg-muted/20 px-4 py-16">
                        <RestrictedTableMessage camps={[tab.id]} />
                      </div>
                    ) : (
                      tab.camp && <CampTribesView camp={tab.camp} reload={reload} />
                    )}
                  </TabsContent>
                ))}
            </div>
          </Tabs>
        )}
      </EditionScope>
    </main>
  )
}
