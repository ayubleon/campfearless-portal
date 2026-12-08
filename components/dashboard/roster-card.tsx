"use client"

import * as React from "react"
import { IconDotsVertical, IconSearch } from "@tabler/icons-react"
import { ArrowRightLeft, Pencil, Phone, Smartphone, SmartphoneNfc, Undo2, UserX } from "lucide-react"
import { FilterTrigger } from "@/components/common/filter-control"
import { FiltersBar, activeFilters } from "@/components/common/filters-bar"
import { Badge } from "@/ui/badge"
import { Button, buttonVariants } from "@/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/ui/dropdown-menu"
import { Input } from "@/ui/input"
import { Select, SelectContent, SelectItem } from "@/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table"
import { cn } from "@/lib/utils"
import { LoadingButton } from "@/components/common/loading-button"
import type { EditDraft } from "@/components/people/edit-camper-dialog"
import type { UndoRequest } from "@/components/dashboard/roster-dialogs"
import { SortableHead } from "@/components/common/sortable-head"
import { TablePagination } from "@/components/common/table-pagination"
import { useSession } from "@/components/session/session-provider"
import { canBeMoved } from "@/lib/move-to-facilitator"
import { attendanceLocked, shownStatus } from "@/lib/camp-closing"
import { campusLabel } from "@/lib/campuses"
import type { CampId } from "@/lib/camp-data"
import { RestrictedTableMessage } from "@/components/common/restricted-camps-notice"
import { TribeLabel } from "@/components/tribes/tribe-label"
import { PhoneTag } from "@/components/dashboard/phone-tag"
import { usePage } from "@/lib/use-page"
import { pageCount } from "@/lib/paging"
import { asksAboutPhone, matchesRosterSearch, type RosterCamper } from "@/lib/roster-camper"
import { searchWithCloseMatches } from "@/lib/search-match"
import { byRank, byText, useSortedRows } from "@/lib/sort"
import { statusClass } from "@/lib/status"
import { useRowMotion } from "@/lib/use-row-motion"
import { useRowFlip, useSwapRows } from "@/lib/use-swap-rows"
import { useFollowHeight, useTabPulse } from "@/lib/use-tab-swap"

// How many rows the roster table starts at; staff can change it with the pager, below.
const defaultRosterPageSize = 10

function RowActions({
  status,
  onUndo,
  onUndoCheckIn,
  onEdit,
  onContact,
  onCancelRegistration,
  movable,
  onMove,
  changeable,
  onChangeTeam,
  phoneLabel,
  onTogglePhone,
  locked,
}: {
  status: string
  movable: boolean
  onMove: () => void
  changeable: boolean
  onChangeTeam: () => void
  // "Phone taken" or "No phone" for a checked-in MYF camper (the label says what the tap will record); null for everyone else.
  phoneLabel: "Phone taken" | "No phone" | null
  onTogglePhone: () => void
  // The camp has closed and the signed-in person isn't a Super admin: attendance can't be changed.
  locked: boolean
  onUndo?: () => void
  onUndoCheckIn?: () => void
  onEdit?: () => void
  onContact?: () => void
  onCancelRegistration?: () => void
}) {
  const checkedOut = status === "Checked out"
  const { can, isSuperAdmin } = useSession()
  const items = {
    move: movable && isSuperAdmin,
    changeTeam: changeable && isSuperAdmin,
    edit: can("edit-campers"),
    undoCheckOut: checkedOut && can("check-out") && !locked,
    undoCheckIn: status === "Checked in" && can("check-in") && !locked,
    phone: phoneLabel !== null && can("check-in") && !locked,
    cancel: can("cancel-registrations"),
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger type="button" className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="More actions">
        <IconDotsVertical />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="min-w-44">
        <DropdownMenuItem onSelect={onContact}>
          <Phone />
          Emergency contact
        </DropdownMenuItem>
        {items.edit && (
          <DropdownMenuItem onSelect={onEdit}>
            <Pencil />
            Edit details
          </DropdownMenuItem>
        )}
        {items.undoCheckOut && (
          <DropdownMenuItem onSelect={onUndo}>
            <Undo2 />
            Undo check out
          </DropdownMenuItem>
        )}
        {items.undoCheckIn && (
          <DropdownMenuItem onSelect={onUndoCheckIn}>
            <Undo2 />
            Undo check in
          </DropdownMenuItem>
        )}
        {items.phone && (
          <DropdownMenuItem onSelect={onTogglePhone}>
            {phoneLabel === "No phone" ? <SmartphoneNfc /> : <Smartphone />}
            {phoneLabel}
          </DropdownMenuItem>
        )}
        {items.move && (
          <DropdownMenuItem onSelect={onMove}>
            <ArrowRightLeft />
            Move to facilitators
          </DropdownMenuItem>
        )}
        {items.changeTeam && (
          <DropdownMenuItem onSelect={onChangeTeam}>
            <ArrowRightLeft />
            Change team
          </DropdownMenuItem>
        )}
        {items.cancel && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={onCancelRegistration}>
              <UserX />
              Cancel registration
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// What the roster shows when every camp it could show is restricted until its own camp day (migration 0054), instead of the table:
// nobody but a Super admin may see campers' or facilitators' details or act on them yet, so none of that is sent to the page, not even a
// facilitator serving "Both" camps (there is nothing else to show once every single camp is off limits). Only a countdown to camp day is.
export function RestrictedRosterCard({ camps }: { camps: CampId[] }) {
  return (
    <Card>
      <CardHeader className="gap-1">
        <CardTitle className="text-base">Camp roster &amp; status monitor</CardTitle>
        <CardDescription>Check in, filter and check out.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="rounded-2xl border bg-muted/20 px-6 py-16">
          <RestrictedTableMessage camps={camps} />
        </div>
      </CardContent>
    </Card>
  )
}

// The dashboard's roster: search, filters, sortable headings and paging. It owns that view state; what a row's buttons do
// (check in, exit permit, undo, cancel, edit) is decided by dashboard-overview.tsx and arrives as the on... callbacks.
export function RosterCard({
  campers,
  cancelledIds,
  camps,
  statusOf,
  exitPermitTimes,
  pending,
  activeId,
  hasPhone,
  onTogglePhone,
  phoneItemsOf,
  onSavePhoneItems,
  onCheckIn,
  onStartExitPermit,
  onContact,
  onCancelRegistration,
  onMove,
  onChangeTeam,
  onEdit,
  onUndo,
}: {
  campers: RosterCamper[]
  cancelledIds: Set<string>
  camps: CampId[]
  statusOf: (id: string, camper: RosterCamper) => string
  exitPermitTimes: Record<string, string>
  pending: boolean
  activeId: string | null
  hasPhone: (id: string) => boolean
  onTogglePhone: (camper: RosterCamper) => void
  phoneItemsOf: (id: string) => string
  onSavePhoneItems: (camper: RosterCamper, items: string) => Promise<boolean>
  onCheckIn: (id: string) => void
  onStartExitPermit: (id: string) => void
  onContact: (camper: RosterCamper) => void
  onCancelRegistration: (camper: RosterCamper) => void
  onMove: (camper: RosterCamper) => void
  onChangeTeam: (camper: RosterCamper) => void
  onEdit: (draft: EditDraft) => void
  onUndo: (request: UndoRequest) => void
}) {
  const { can, isSuperAdmin } = useSession()
  // The roster has its own Camp filter instead of following the camp tabs at the top: a tab chosen up the page was easy to forget by the
  // time a search below came up empty. Changing it moves the rows: the ones that go slide away, the rest glide to their place, new ones fade in.
  const [campFilter, setCampFilter] = React.useState("all")
  const { swapping } = useTabPulse(campFilter)
  const bodyRef = React.useRef<HTMLTableSectionElement>(null)
  const [search, setSearch] = React.useState("")
  const [campusFilter, setCampusFilter] = React.useState("all")
  const [roleFilter, setRoleFilter] = React.useState("all")
  const [statusFilter, setStatusFilter] = React.useState("all")
  const [phoneFilter, setPhoneFilter] = React.useState("all")
  // The roster shows ten campers a page; any search, filter, sort or tab change goes back to the first page.
  const [rosterPageSize, setRosterPageSize] = React.useState(defaultRosterPageSize)
  const onRoster = campers.filter((camper) => !cancelledIds.has(camper.id))
  const motion = useRowMotion(
    onRoster,
    (camper) => camper.id,
    (camper) => statusOf(camper.id, camper)
  )
  const campusOptions = Array.from(new Set(campers.map((camper) => camper.campus))).sort()
  // A facilitator who serves Both camps is on the roster of each.
  const passesFilters = (camper: RosterCamper) =>
    (campFilter === "all" || camper.camp === campFilter || camper.camp === "Both") &&
    (campusFilter === "all" || camper.campus === campusFilter) &&
    (roleFilter === "all" || camper.role === roleFilter) &&
    (statusFilter === "all" || statusOf(camper.id, camper) === statusFilter) &&
    (phoneFilter === "all" || hasPhone(camper.id))
  // The list follows the search a moment behind the typing, so each key shows at once even while every name is checked for slips.
  const listSearch = React.useDeferredValue(search)
  // A name typed with a slip shows the closest names instead when nobody matches exactly (lib/search-match.ts).
  const searchResult = searchWithCloseMatches(
    motion.rows,
    listSearch,
    (camper) => matchesRosterSearch(camper, listSearch),
    (camper) => [camper.name]
  )
  const showingCloseMatches = searchResult.close.length > 0
  const searched = showingCloseMatches ? searchResult.close : searchResult.found
  const filtered = searched.filter(passesFilters).map((camper) => ({ camper, id: camper.id }))
  // A filter left on used to hide the person being searched for without a word, so the roster says how many matches are out of sight,
  // and Show them clears the filters but keeps the search.
  const searching = listSearch.trim() !== ""
  const hiddenByFilters = searching ? searched.length - filtered.length : 0
  const clearFilters = () => {
    setCampFilter("all")
    setCampusFilter("all")
    setRoleFilter("all")
    setStatusFilter("all")
    setPhoneFilter("all")
  }
  const filtersInUse = activeFilters(
    { campFilter, campusFilter, roleFilter, statusFilter, phoneFilter },
    { campFilter: "all", campusFilter: "all", roleFilter: "all", statusFilter: "all", phoneFilter: "all" }
  )
  // Heading clicks sort the roster. Default: A to Z by first name. Status groups follow the camper's journey.
  type Row = { camper: RosterCamper; id: string }
  const hasNote = (value: string) => (value !== "-" ? 0 : 1)
  const statusRank = byRank(["Registered", "Checked in", "Checked out"])
  const {
    rows: sortedRows,
    sort,
    toggle,
  } = useSortedRows<Row>(
    filtered,
    {
      camper: (a, b) => byText(a.camper.name, b.camper.name),
      age: (a, b) => a.camper.age - b.camper.age,
      gender: (a, b) => byText(a.camper.gender, b.camper.gender),
      camp: (a, b) => byText(a.camper.camp, b.camper.camp),
      campus: (a, b) => byText(a.camper.campus, b.camper.campus),
      tribe: (a, b) => byText(a.camper.tribe ?? "", b.camper.tribe ?? ""),
      status: (a, b) => statusRank(statusOf(a.id, a.camper), statusOf(b.id, b.camper)),
      medical: (a, b) => hasNote(a.camper.medical) - hasNote(b.camper.medical) || byText(a.camper.medical, b.camper.medical),
    },
    (a, b) => byText(a.camper.name, b.camper.name)
  )
  const [rosterPage, setRosterPage] = usePage(
    JSON.stringify([listSearch, campFilter, campusFilter, roleFilter, statusFilter, phoneFilter, sort, rosterPageSize])
  )
  const currentRosterPage = Math.min(rosterPage, pageCount(sortedRows.length, rosterPageSize))
  const pagedRows = sortedRows.slice((currentRosterPage - 1) * rosterPageSize, currentRosterPage * rosterPageSize)
  const shownRows = useSwapRows(pagedRows, (row) => row.id, swapping)
  useRowFlip(bodyRef, swapping)
  const swapRef = useFollowHeight(shownRows.releasing)
  // The Camp column shows whenever there is more than one camp, so people with the same name in different camps can be told apart.
  const showCampColumn = camps.length > 1
  return (
    <Card ref={swapRef as React.Ref<HTMLDivElement>} data-swap={swapping ? "swapping" : "idle"}>
      <CardHeader className="gap-1">
        <CardTitle className="text-base">Camp roster &amp; status monitor</CardTitle>
        <CardDescription>Check in, filter and check out.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {/* The search keeps a usable width: when the filters and Clear filters don't fit beside it, they wrap onto the next line
            instead of squeezing the search down to its icon. */}
        <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center md:justify-between">
          <div className="relative max-w-md flex-1 md:min-w-64">
            <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="border bg-input/50 pl-8"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search by name, phone, M-Pesa code"
              placeholder="Search"
            />
          </div>
          <FiltersBar active={filtersInUse} onReset={clearFilters}>
            {camps.length > 1 && (
              <Select value={campFilter} onValueChange={setCampFilter}>
                <FilterTrigger aria-label="Camp" active={campFilter !== "all"} />
                <SelectContent>
                  <SelectItem value="all">All camps</SelectItem>
                  {camps.map((camp) => (
                    <SelectItem key={camp} value={camp}>
                      {camp}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Select value={campusFilter} onValueChange={setCampusFilter}>
              <FilterTrigger aria-label="Campus" active={campusFilter !== "all"} />
              <SelectContent>
                <SelectItem value="all">All campuses</SelectItem>
                {campusOptions.map((option) => (
                  <SelectItem key={option} value={option}>
                    {campusLabel(option)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <FilterTrigger aria-label="Role" active={roleFilter !== "all"} />
              <SelectContent>
                <SelectItem value="all">All roles</SelectItem>
                <SelectItem value="Camper">Campers</SelectItem>
                <SelectItem value="Facilitator">Facilitators</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <FilterTrigger aria-label="Status" active={statusFilter !== "all"} />
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="Registered">Registered</SelectItem>
                <SelectItem value="Checked in">Checked in</SelectItem>
                <SelectItem value="Checked out">Checked out</SelectItem>
              </SelectContent>
            </Select>
            {camps.includes("MYF") && (
              <Select value={phoneFilter} onValueChange={setPhoneFilter}>
                <FilterTrigger aria-label="Phone" active={phoneFilter !== "all"} />
                <SelectContent>
                  <SelectItem value="all">All phones</SelectItem>
                  <SelectItem value="taken">Phone ({onRoster.filter((camper) => hasPhone(camper.id)).length})</SelectItem>
                </SelectContent>
              </Select>
            )}
          </FiltersBar>
        </div>
        {showingCloseMatches && <p className="text-sm text-muted-foreground">No exact match. Showing the closest names.</p>}
        {hiddenByFilters > 0 && (
          <p className="text-sm text-muted-foreground">
            {hiddenByFilters} more {hiddenByFilters === 1 ? "match is" : "matches are"} hidden by your filters.{" "}
            <Button type="button" variant="link" className="h-auto p-0 text-sm" onClick={clearFilters}>
              Show them
            </Button>
          </p>
        )}
        {/* On a phone the table runs edge to edge inside the card (no side border, no corners), so the columns get the width the card padding would take. */}
        <div className="-mx-(--card-spacing) overflow-x-auto border-y sm:mx-0 sm:rounded-2xl sm:border">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <SortableHead label="Camper" sortKey="camper" sort={sort} onSort={toggle} />
                <SortableHead label="Age" sortKey="age" sort={sort} onSort={toggle} className="text-center" centred />
                <SortableHead label="Gender" sortKey="gender" sort={sort} onSort={toggle} />
                {showCampColumn && <SortableHead label="Camp" sortKey="camp" sort={sort} onSort={toggle} />}
                <SortableHead label="Campus" sortKey="campus" sort={sort} onSort={toggle} />
                <SortableHead label="Tribe" sortKey="tribe" sort={sort} onSort={toggle} />
                <SortableHead label="Status" sortKey="status" sort={sort} onSort={toggle} />
                {can("view-medical") && <SortableHead label="Medical & needs" sortKey="medical" sort={sort} onSort={toggle} wrap className="min-w-28" />}
                <TableHead className="whitespace-nowrap">Actions</TableHead>
                <TableHead className="w-10">
                  <span className="sr-only">More actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody ref={bodyRef}>
              {shownRows.rows.map(({ camper, id }) => (
                <TableRow
                  key={`${camper.name}-${id}`}
                  data-row-id={id}
                  className={cn(
                    "hover:bg-muted/50",
                    motion.leaving(id) && "row-leaving",
                    shownRows.leaving(id) && "row-swap-leaving",
                    shownRows.entering(id) && "row-swap-enter"
                  )}
                >
                  <TableCell className="whitespace-nowrap">
                    <div className="flex items-center gap-2 font-medium">
                      {camper.name}
                      {hasPhone(id) && (
                        <PhoneTag
                          id={id}
                          name={camper.name}
                          items={phoneItemsOf(id)}
                          canEdit={statusOf(id, camper) === "Checked in" && can("check-in") && !attendanceLocked(camper.camp, isSuperAdmin)}
                          pending={pending}
                          onSave={(items) => onSavePhoneItems(camper, items)}
                        />
                      )}
                    </div>
                    <div className="text-muted-foreground tabular-nums">
                      {camper.phone || "-"}
                      {camper.waived ? " · Fee waived" : ""}
                    </div>
                    {camper.role === "Facilitator" && <div className="text-muted-foreground">Facilitator, {camper.team}</div>}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-center tabular-nums">{camper.age}</TableCell>
                  <TableCell className="whitespace-nowrap">{camper.gender}</TableCell>
                  {showCampColumn && <TableCell className="whitespace-nowrap">{camper.camp}</TableCell>}
                  <TableCell className="whitespace-nowrap">{campusLabel(camper.campus)}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {camper.tribe && camper.tribeColour ? (
                      <TribeLabel name={camper.tribe} colour={camper.tribeColour} />
                    ) : (
                      <span className="text-muted-foreground">-</span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <Badge
                      variant="outline"
                      className={cn("whitespace-nowrap", statusClass(shownStatus(statusOf(id, camper), camper.camp)), motion.popping(id) && "badge-pop")}
                    >
                      {shownStatus(statusOf(id, camper), camper.camp)}
                    </Badge>
                  </TableCell>
                  {can("view-medical") && (
                    <TableCell className={cn("min-w-28 max-w-40 whitespace-normal wrap-anywhere", camper.medical === "-" && "text-muted-foreground")}>
                      {camper.medical}
                    </TableCell>
                  )}
                  <TableCell className="whitespace-nowrap">
                    {statusOf(id, camper) === "Registered" ? (
                      !can("check-in") || attendanceLocked(camper.camp, isSuperAdmin) ? (
                        <span className="text-sm text-muted-foreground">-</span>
                      ) : (
                        <LoadingButton
                          type="button"
                          pending={pending && activeId === id}
                          loadingLabel="Checking in..."
                          disabled={pending}
                          onClick={() => onCheckIn(id)}
                        >
                          Check in
                        </LoadingButton>
                      )
                    ) : statusOf(id, camper) === "Checked in" ? (
                      !can("check-out") || attendanceLocked(camper.camp, isSuperAdmin) ? (
                        <span className="text-sm text-muted-foreground">-</span>
                      ) : (
                        <Button type="button" variant="outline" onClick={() => onStartExitPermit(id)}>
                          Check out
                        </Button>
                      )
                    ) : (
                      <span className="text-sm text-muted-foreground">{exitPermitTimes[id] ?? ""}</span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <RowActions
                      onContact={() => onContact(camper)}
                      onCancelRegistration={() => onCancelRegistration(camper)}
                      movable={canBeMoved(camper, statusOf(id, camper))}
                      onMove={() => onMove(camper)}
                      changeable={camper.role === "Facilitator"}
                      onChangeTeam={() => onChangeTeam(camper)}
                      phoneLabel={asksAboutPhone(camper) && statusOf(id, camper) === "Checked in" ? (hasPhone(id) ? "No phone" : "Phone taken") : null}
                      onTogglePhone={() => onTogglePhone(camper)}
                      locked={attendanceLocked(camper.camp, isSuperAdmin)}
                      onEdit={() =>
                        onEdit({
                          id,
                          firstName: camper.name.split(" ")[0],
                          lastName: camper.name.split(" ").slice(1).join(" "),
                          age: camper.ageLine.match(/Age: (\d+)/)?.[1] ?? "",
                          gender: camper.ageLine.includes("Female") ? "Female" : "Male",
                          phone: camper.phone,
                          baptized: camper.baptised ? "Yes" : "No",
                          medical: camper.medical !== "-",
                          medicalDetails: camper.medical !== "-" ? camper.medical : "",
                          contact: {
                            firstName: camper.contactFirstName,
                            lastName: camper.contactLastName,
                            phone: camper.contactPhone,
                            relationship: camper.contactRelationship,
                          },
                          team: camper.team,
                          serving: camper.role === "Facilitator" ? camper.camp : "",
                        })
                      }
                      status={statusOf(id, camper)}
                      onUndo={() => onUndo({ kind: "check-out", camper })}
                      onUndoCheckIn={() => onUndo({ kind: "check-in", camper })}
                    />
                  </TableCell>
                </TableRow>
              ))}
              {sortedRows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={11} className="h-24 text-center text-muted-foreground">
                    <span className="flex flex-col items-center gap-1">
                      No campers match these filters.
                      <Button
                        type="button"
                        variant="link"
                        className="h-auto p-0 text-sm"
                        onClick={() => {
                          setSearch("")
                          clearFilters()
                        }}
                      >
                        Clear filters
                      </Button>
                    </span>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <TablePagination page={currentRosterPage} pageSize={rosterPageSize} total={sortedRows.length} onPage={setRosterPage} onPageSize={setRosterPageSize} />
      </CardContent>
    </Card>
  )
}
