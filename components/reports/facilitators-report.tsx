"use client"

import { FilterTrigger } from "@/components/common/filter-control"
import { useSession } from "@/components/session/session-provider"
import { EditCamperDialog, type EditDraft } from "@/components/people/edit-camper-dialog"
import { TablePagination } from "@/components/common/table-pagination"
import { usePage } from "@/lib/use-page"
import { pageCount } from "@/lib/paging"
import * as React from "react"
import { IconSearch } from "@tabler/icons-react"
import { FiltersBar, activeFilters } from "@/components/common/filters-bar"
import { SortableHead } from "@/components/common/sortable-head"
import { byNumber, byRank, byText, useSortedRows } from "@/lib/sort"
import { SummaryTable } from "@/components/reports/summary-table"
import { teamSummary } from "@/lib/report-summaries"
import { campusLabel, campusesOfNetwork, filterCampuses, invitedCampus, networkNames, networkOfCampus } from "@/lib/campuses"
import { facilitators as facilitatorRecords, facilitatorTeams, fullName, paymentOf } from "@/lib/records"
import { runningCamps, type CampId } from "@/lib/camp-data"
import { useRestrictedCamps } from "@/lib/use-restricted-camps"
import { RestrictedCampsNotice } from "@/components/common/restricted-camps-notice"
import { currentEditionIds, editionLabel, editionRank, editionTitle } from "@/lib/editions"
import { statusClass } from "@/lib/status"
import { cn } from "@/lib/utils"
import { Badge } from "@/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card"
import { Input } from "@/ui/input"
import { Select, SelectContent, SelectItem } from "@/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table"
import { useVisibleCamps, defaultEditionIds, FilterSelect, campsTitle, CampFilter, EditionFilter, useEditionRecords } from "@/components/reports/report-filters"
import { TitleCard, PrintData, PrintPreview, describeFilters } from "@/components/reports/report-print"
import { draftOf, applyEdit } from "@/components/reports/report-editing"
import { ChangeFacilitatorTeamDialog } from "@/components/people/change-facilitator-team-dialog"
import { servingChoices } from "@/lib/change-facilitator-team"
import { hydrateFromServer } from "@/lib/hydrate"
import { rpcOk } from "@/lib/api"
import { liveMode } from "@/lib/supabase"
import { useChangeFacilitatorTeam } from "@/lib/use-change-facilitator-team"
import { ColumnsMenu, EmptyReportRows, RowActionsMenu } from "@/components/reports/report-table-parts"
import { paymentLabel, dash, registeredText, byTime } from "@/lib/report-format"

export type Facilitator = {
  id: string
  name: string
  age: number
  gender: "Male" | "Female"
  phone: string
  team: string
  camp: "MYF" | "MYA" | "Both" // chosen when registering: "Both" serves MYF and MYA
  campus: string
  contactName: string
  contactPhone: string
  status: "Registered" | "Checked in" | "Checked out"
  medical: string
  payment: "Verified" | "Awaiting verification" | "Flagged" | "Waived"
  mpesaCode: string
  registeredAt: string
  edition: string
}

// Facilitator teams are the roles that can't sign in (Users and roles). Facilitators pay the shared fee.
const teamNames = facilitatorTeams

// Built when the report opens (the records may have been loaded from the database after this file was read).
const buildFacilitatorRoster = (): Facilitator[] =>
  facilitatorRecords.map((record) => ({
    id: record.id,
    name: fullName(record),
    age: record.age,
    gender: record.gender,
    phone: record.phone,
    team: record.team,
    camp: record.camp,
    campus: record.campus,
    contactName: fullName(record.contact),
    contactPhone: record.contact.phone,
    status: record.status,
    medical: dash(record.medical),
    payment: record.feeWaived ? "Waived" : paymentOf(record) ? paymentLabel[paymentOf(record)!.status] : "Waived",
    mpesaCode: paymentOf(record)?.code ?? "",
    registeredAt: record.registeredAt ?? "",
    edition: record.editionId,
  }))

type FacilitatorFilters = {
  camps: string[]
  network: string
  gender: string
  campus: string
  team: string
  status: string
  payment: string
  template: string
  editions: string[]
}

const emptyFacilitatorFilters = (camps: string[]): FacilitatorFilters => ({
  camps,
  network: "all",
  gender: "all",
  campus: "all",
  team: "all",
  status: "all",
  payment: "all",
  template: "none",
  editions: defaultEditionIds(),
})

// Like the campers report: Facilitator (name, phone beneath), then these in this order.
const facilitatorColumns = [
  { id: "age", label: "Age" },
  { id: "gender", label: "Gender" },
  { id: "team", label: "Team" },
  { id: "camp", label: "Camp" },
  { id: "campus", label: "Campus" },
  { id: "status", label: "Status" },
  { id: "payment", label: "Payment" },
  { id: "mpesaCode", label: "M-Pesa code" },
  { id: "registeredAt", label: "Reg date" },
  { id: "medical", label: "Medical or special needs" },
  { id: "contact", label: "Emergency contact" },
] as const

type FacilitatorColumnId = (typeof facilitatorColumns)[number]["id"]

const defaultFacilitatorColumns: FacilitatorColumnId[] = ["age", "gender", "team", "camp", "campus", "status", "medical", "contact"]

const facilitatorTemplates: {
  id: string
  label: string
  filters: Partial<FacilitatorFilters>
  columns: FacilitatorColumnId[]
  match?: (facilitator: Facilitator) => boolean
  summary?: boolean
}[] = [
  {
    id: "medical",
    label: "Medical and special needs",
    filters: {},
    columns: ["age", "gender", "team", "camp", "medical", "contact"],
    match: (facilitator) => facilitator.medical !== "-",
  },
  { id: "not-arrived", label: "Not yet checked in", filters: { status: "Registered" }, columns: ["team", "camp", "status", "contact"] },
  { id: "flagged-payments", label: "Flagged payments", filters: { payment: "Flagged" }, columns: ["team", "camp", "payment", "mpesaCode", "contact"] },
  // Counts instead of a list: how many facilitators each team has, written as plain lines that can be copied into a message.
  { id: "team-numbers", label: "Facilitators per team", filters: {}, columns: ["team", "camp"], summary: true },
]

function facilitatorTitle(filters: FacilitatorFilters, allCamps: string[]) {
  const template = facilitatorTemplates.find((item) => item.id === filters.template)
  const parts = [
    campsTitle(filters.camps, allCamps),
    "facilitators",
    filters.team !== "all" && `· ${filters.team.toLowerCase()}`,
    filters.gender !== "all" && filters.gender.toLowerCase(),
    filters.network !== "all" && `in the ${filters.network} network`,
    filters.campus !== "all" && (filters.campus === invitedCampus ? "from outside Mavuno" : `at ${filters.campus}`),
    filters.payment !== "all" && filters.payment.toLowerCase(),
    filters.status !== "all" && filters.status.toLowerCase(),
    template && `· ${template.label.toLowerCase()}`,
  ].filter(Boolean)
  return `${parts.join(" ")} ${editionTitle(filters.editions)}`
}

export function FacilitatorsReport({ loaded }: { loaded: number }) {
  const [query, setQuery] = React.useState("")
  const { facilitatorCamps } = useVisibleCamps()
  const [filters, setFilters] = React.useState<FacilitatorFilters>(emptyFacilitatorFilters(facilitatorCamps))
  const [visible, setVisible] = React.useState<FacilitatorColumnId[]>(defaultFacilitatorColumns)
  const [title, setTitle] = React.useState(facilitatorTitle(emptyFacilitatorFilters(facilitatorCamps), facilitatorCamps))
  const [titleEdited, setTitleEdited] = React.useState(false)

  const template = facilitatorTemplates.find((item) => item.id === filters.template)
  const [version, setVersion] = React.useState(0)
  const [fetched, setFetched] = React.useState(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- version, loaded and fetched are counters raised on purpose to rebuild the rows from the shared lists; they are never read inside
  const facilitatorRoster = React.useMemo(() => buildFacilitatorRoster(), [version, loaded, fetched])
  const loadingEditions = useEditionRecords(filters.editions, () => setFetched((current) => current + 1))
  const [pageSize, setPageSize] = React.useState(20)
  const [editing, setEditing] = React.useState<EditDraft | null>(null)
  // Changing a facilitator's team and camp (Super admin only): once saved, the records are read again and the rows rebuilt.
  const { changing, setChanging, confirmChange, changePending } = useChangeFacilitatorTeam({
    rpcOk,
    afterChange: async () => {
      if (liveMode) await hydrateFromServer()
      setVersion((current) => current + 1)
    },
  })
  // A restricted camp's facilitators aren't sent to this screen at all (migration 0054). A facilitator serving "Both" camps is
  // never restricted on their own (there is no single camp day for them to wait for) — unless every running camp is restricted,
  // in which case there is nothing else to show and they are left out too, matching the dashboard roster.
  const running = runningCamps()
  const restrictedCamps = useRestrictedCamps(running)
  const allRestricted = restrictedCamps.length > 0 && restrictedCamps.length === running.length
  const matchesFacilitatorFilters = (facilitator: Facilitator) =>
    `${facilitator.name} ${facilitator.phone} ${facilitator.contactPhone} ${facilitator.mpesaCode}`.toLowerCase().includes(query.trim().toLowerCase()) &&
    filters.editions.includes(facilitator.edition) &&
    // MYF and MYA include the facilitators who chose Both; "Both" lists only those.
    (filters.camps.includes(facilitator.camp) || (facilitator.camp === "Both" && filters.camps.some((camp) => camp !== "Both"))) &&
    (filters.gender === "all" || facilitator.gender === filters.gender) &&
    (filters.network === "all" || networkOfCampus(facilitator.campus) === filters.network) &&
    (filters.campus === "all" || facilitator.campus === filters.campus) &&
    (filters.team === "all" || facilitator.team === filters.team) &&
    (filters.status === "all" || facilitator.status === filters.status) &&
    (filters.payment === "all" || facilitator.payment === filters.payment) &&
    (!template?.match || template.match(facilitator))
  const facilitatorIsRestricted = (facilitator: Facilitator) =>
    currentEditionIds.includes(facilitator.edition) && (allRestricted || restrictedCamps.includes(facilitator.camp as CampId))
  // Whether the filters alone (ignoring the restriction) would still show nobody, so the empty table can tell the two apart.
  const facilitatorsWithoutRestriction = facilitatorRoster.filter(matchesFacilitatorFilters)
  const rows = facilitatorsWithoutRestriction.filter((facilitator) => !facilitatorIsRestricted(facilitator))

  // Heading clicks sort the list, and the preview, the printout and the CSV follow it. Default: A to Z by first name.
  const hasNote = (value: string) => (value !== "-" ? 0 : 1)
  const statusRank = byRank(["Registered", "Checked in", "Checked out"])
  const {
    rows: sortedRows,
    sort,
    toggle,
  } = useSortedRows<Facilitator>(
    rows,
    {
      facilitator: (a, b) => byText(a.name, b.name),
      age: (a, b) => byNumber(a.age, b.age),
      gender: (a, b) => byText(a.gender, b.gender),
      contact: (a, b) => byText(a.contactName, b.contactName),
      team: (a, b) => byText(a.team, b.team),
      camp: (a, b) => byRank(["MYF", "MYA", "Both"])(a.camp, b.camp),
      campus: (a, b) => byText(a.campus, b.campus),
      edition: (a, b) => editionRank(a.edition) - editionRank(b.edition),
      status: (a, b) => statusRank(a.status, b.status),
      payment: (a, b) => byRank(["Flagged", "Awaiting verification", "Verified", "Waived"])(a.payment, b.payment),
      mpesaCode: (a, b) => byText(a.mpesaCode || "~", b.mpesaCode || "~"),
      registeredAt: (a, b) => byTime(a.registeredAt, b.registeredAt),
      medical: (a, b) => hasNote(a.medical) - hasNote(b.medical) || byText(a.medical, b.medical),
    },
    (a, b) => byText(a.name, b.name)
  )

  const updateFilters = (patch: Partial<FacilitatorFilters>) => {
    const next = { ...filters, ...patch }
    setFilters(next)
    if (!titleEdited) setTitle(facilitatorTitle(next, facilitatorCamps))
  }
  const applyTemplate = (id: string) => {
    const chosen = facilitatorTemplates.find((item) => item.id === id)
    if (!chosen) {
      updateFilters({ template: "none" })
      setVisible(defaultFacilitatorColumns)
      return
    }
    updateFilters({ ...emptyFacilitatorFilters(facilitatorCamps), camps: filters.camps, editions: filters.editions, ...chosen.filters, template: id })
    setVisible(chosen.columns)
  }
  const reset = () => {
    setQuery("")
    setFilters(emptyFacilitatorFilters(facilitatorCamps))
    setVisible(defaultFacilitatorColumns)
    setTitle(facilitatorTitle(emptyFacilitatorFilters(facilitatorCamps), facilitatorCamps))
    setTitleEdited(false)
  }
  const { can, isSuperAdmin } = useSession()
  const medicalHidden = (id: string) => !can("view-medical") && id === "medical"
  const show = (id: FacilitatorColumnId) => visible.includes(id) && !medicalHidden(id)
  const multiEdition = filters.editions.length > 1
  const [previewing, setPreviewing] = React.useState(false)
  const cell = (facilitator: Facilitator, id: FacilitatorColumnId) =>
    ({
      age: String(facilitator.age),
      gender: facilitator.gender,
      contact: `${facilitator.contactName}\n${facilitator.contactPhone}`,
      team: facilitator.team,
      camp: facilitator.camp,
      campus: campusLabel(facilitator.campus),
      status: facilitator.status,
      payment: facilitator.payment,
      mpesaCode: facilitator.mpesaCode || "-",
      registeredAt: registeredText(facilitator.registeredAt),
      medical: facilitator.medical,
    })[id]
  const shownColumns = facilitatorColumns.filter((column) => show(column.id))
  const teamNumbers = template?.summary ? teamSummary(rows, teamNames) : null
  const printData: PrintData = {
    title: title,
    edition: editionTitle(filters.editions),
    camp: campsTitle(filters.camps, facilitatorCamps),
    filters: describeFilters(
      [
        ["Team", filters.team],
        ["Network", filters.network],
        ["Gender", filters.gender],
        ["Campus", filters.campus],
        ["Payment", filters.payment],
        ["Status", filters.status],
      ],
      query,
      template?.label
    ),
    columns: teamNumbers ? ["Team", "Facilitators"] : ["Facilitator", ...(multiEdition ? ["Edition"] : []), ...shownColumns.map((column) => column.label)],
    rows: teamNumbers
      ? teamNumbers.rows.map((row) => row.cells)
      : sortedRows.map((facilitator) => [
          `${facilitator.name}\n${facilitator.phone || "-"}`,
          ...(multiEdition ? [editionLabel(facilitator.edition)] : []),
          ...shownColumns.map((column) => cell(facilitator, column.id)),
        ]),
    footer: "Confidential. Contains personal data. Handle under the Data Protection Act.",
  }

  // The page shows ten to fifty rows at a time; the printout, PDF, Excel and CSV below use every row that matches the filters.
  const [page, setPage] = usePage(JSON.stringify([query, filters, sort, pageSize]))
  const currentPage = Math.min(page, pageCount(sortedRows.length, pageSize))
  const pagedRows = sortedRows.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  return (
    <>
      <Card className="min-w-0 print:hidden">
        <CardHeader>
          <CardTitle className="text-base">Facilitator roster & status monitor</CardTitle>
          <CardDescription>Filter, review and print facilitator records by team.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="relative max-w-md">
            <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="border bg-input/50 pl-8"
              aria-label="Search by name, phone"
              placeholder="Search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <FiltersBar active={activeFilters(filters, emptyFacilitatorFilters(facilitatorCamps))} onReset={reset}>
            <EditionFilter value={filters.editions} onChange={(editions) => updateFilters({ editions })} />
            <CampFilter value={filters.camps} options={facilitatorCamps} onChange={(camps) => updateFilters({ camps })} />
            <FilterSelect label="Team" value={filters.team} onChange={(team) => updateFilters({ team })} all="All facilitators" options={teamNames} />
            <FilterSelect
              label="Network"
              value={filters.network}
              onChange={(network) => updateFilters({ network, campus: "all" })}
              all="All networks"
              options={networkNames()}
            />
            <FilterSelect
              label="Campus"
              value={filters.campus}
              onChange={(campus) => updateFilters({ campus })}
              all="All campuses"
              options={filters.network === "all" ? filterCampuses() : campusesOfNetwork(filters.network)}
              labelOf={campusLabel}
            />
            <FilterSelect
              label="Status"
              value={filters.status}
              onChange={(status) => updateFilters({ status })}
              all="All statuses"
              options={["Registered", "Checked in", "Checked out"]}
            />
            <FilterSelect
              label="Payment"
              value={filters.payment}
              onChange={(payment) => updateFilters({ payment })}
              all="All payments"
              options={["Verified", "Awaiting verification", "Flagged", "Waived"]}
            />
            <FilterSelect
              label="Gender"
              value={filters.gender}
              onChange={(gender) => updateFilters({ gender })}
              all="All genders"
              options={["Female", "Male"]}
            />
          </FiltersBar>
        </CardContent>
      </Card>

      {rows.length > 0 && facilitatorsWithoutRestriction.length > rows.length && (
        <RestrictedCampsNotice camps={restrictedCamps} message="Its facilitators aren't shown here until then." />
      )}
      <TitleCard
        title={title}
        onTitle={(value) => {
          setTitle(value)
          setTitleEdited(true)
        }}
        count={rows.length}
        total={facilitatorRoster.length}
        onPreview={() => setPreviewing(true)}
      >
        <Select value={filters.template} onValueChange={applyTemplate}>
          <FilterTrigger aria-label="Report template" />
          <SelectContent>
            <SelectItem value="none">No report template</SelectItem>
            {facilitatorTemplates
              .filter((item) => can("view-medical") || item.id !== "medical")
              .map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.label}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
        <ColumnsMenu columns={facilitatorColumns} visible={visible} setVisible={setVisible} isHidden={medicalHidden} />
      </TitleCard>
      <PrintPreview open={previewing} data={printData} onClose={() => setPreviewing(false)} />

      {teamNumbers ? (
        <SummaryTable columns={["Team", "Facilitators"]} rows={teamNumbers.rows} copyText={teamNumbers.lines.join("\n")} />
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border print:hidden">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <SortableHead label="Facilitator" sortKey="facilitator" sort={sort} onSort={toggle} />
                  {multiEdition && <SortableHead label="Edition" sortKey="edition" sort={sort} onSort={toggle} />}
                  {show("age") && <SortableHead label="Age" sortKey="age" sort={sort} onSort={toggle} className="text-center" centred />}
                  {show("gender") && <SortableHead label="Gender" sortKey="gender" sort={sort} onSort={toggle} />}
                  {show("team") && <SortableHead label="Team" sortKey="team" sort={sort} onSort={toggle} />}
                  {show("camp") && <SortableHead label="Camp" sortKey="camp" sort={sort} onSort={toggle} />}
                  {show("campus") && <SortableHead label="Campus" sortKey="campus" sort={sort} onSort={toggle} />}
                  {show("status") && <SortableHead label="Status" sortKey="status" sort={sort} onSort={toggle} />}
                  {show("payment") && <SortableHead label="Payment" sortKey="payment" sort={sort} onSort={toggle} />}
                  {show("mpesaCode") && <SortableHead label="M-Pesa code" sortKey="mpesaCode" sort={sort} onSort={toggle} />}
                  {show("registeredAt") && <SortableHead label="Reg date" sortKey="registeredAt" sort={sort} onSort={toggle} />}
                  {show("medical") && <SortableHead label="Medical or special needs" sortKey="medical" sort={sort} onSort={toggle} />}
                  {show("contact") && <SortableHead label="Emergency contact" sortKey="contact" sort={sort} onSort={toggle} />}
                  <TableHead className="w-10 print:hidden">
                    <span className="sr-only">More actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedRows.map((facilitator) => (
                  <TableRow key={facilitator.id} className="hover:bg-muted/50">
                    <TableCell className="whitespace-nowrap">
                      <div className="font-medium">{facilitator.name}</div>
                      <div className="text-muted-foreground tabular-nums">{facilitator.phone || "-"}</div>
                    </TableCell>
                    {multiEdition && <TableCell className="whitespace-nowrap">{editionLabel(facilitator.edition)}</TableCell>}
                    {show("age") && <TableCell className="whitespace-nowrap text-center tabular-nums">{facilitator.age}</TableCell>}
                    {show("gender") && <TableCell className="whitespace-nowrap">{facilitator.gender}</TableCell>}
                    {show("team") && <TableCell className="whitespace-nowrap">{facilitator.team}</TableCell>}
                    {show("camp") && <TableCell className="whitespace-nowrap">{facilitator.camp}</TableCell>}
                    {show("campus") && <TableCell className="whitespace-nowrap">{campusLabel(facilitator.campus)}</TableCell>}
                    {show("status") && (
                      <TableCell className="whitespace-nowrap">
                        <Badge variant="outline" className={cn("whitespace-nowrap", statusClass(facilitator.status))}>
                          {facilitator.status}
                        </Badge>
                      </TableCell>
                    )}
                    {show("payment") && <TableCell className="whitespace-nowrap">{facilitator.payment}</TableCell>}
                    {show("mpesaCode") && (
                      <TableCell className={cn("whitespace-nowrap tabular-nums", !facilitator.mpesaCode && "text-muted-foreground")}>
                        {facilitator.mpesaCode || "-"}
                      </TableCell>
                    )}
                    {show("registeredAt") && (
                      <TableCell className={cn("whitespace-nowrap tabular-nums", !facilitator.registeredAt && "text-muted-foreground")}>
                        {registeredText(facilitator.registeredAt)}
                      </TableCell>
                    )}
                    {show("medical") && (
                      <TableCell className={cn("min-w-28 max-w-40 whitespace-normal wrap-anywhere", facilitator.medical === "-" && "text-muted-foreground")}>
                        {facilitator.medical}
                      </TableCell>
                    )}
                    {show("contact") && (
                      <TableCell className="whitespace-nowrap">
                        <div>{facilitator.contactName}</div>
                        <div className="text-muted-foreground tabular-nums">{facilitator.contactPhone}</div>
                      </TableCell>
                    )}
                    <RowActionsMenu
                      name={facilitator.name}
                      onChangeTeam={
                        isSuperAdmin && currentEditionIds.includes(facilitator.edition)
                          ? () => setChanging({ id: facilitator.id, name: facilitator.name, team: facilitator.team, camp: facilitator.camp })
                          : undefined
                      }
                      onEdit={
                        can("edit-campers") && currentEditionIds.includes(facilitator.edition)
                          ? () => {
                              const record = facilitatorRecords.find((entry) => entry.id === facilitator.id)
                              if (record) setEditing(draftOf(record))
                            }
                          : undefined
                      }
                    />
                  </TableRow>
                ))}
                {rows.length === 0 && (
                  <EmptyReportRows
                    columnCount={visible.length + 2}
                    loading={loadingEditions}
                    nothingMatches={facilitatorsWithoutRestriction.length === 0}
                    noun="facilitators"
                    restrictedCamps={restrictedCamps}
                    onClear={reset}
                  />
                )}
              </TableBody>
            </Table>
          </div>
          {sortedRows.length > 0 && (
            <div className="print:hidden">
              <TablePagination page={currentPage} pageSize={pageSize} total={sortedRows.length} onPage={setPage} onPageSize={setPageSize} />
            </div>
          )}
        </>
      )}
      <ChangeFacilitatorTeamDialog
        target={changing}
        teams={facilitatorTeams}
        campOptions={servingChoices(running, changing?.camp ?? "")}
        pending={changePending}
        onClose={() => setChanging(null)}
        onConfirm={confirmChange}
      />
      <EditCamperDialog
        draft={editing}
        subject={editing ? { role: "Facilitator", camp: "" } : null}
        onClose={() => setEditing(null)}
        onSaved={(saved) => void applyEdit(facilitatorRecords, saved).then(() => setVersion((current) => current + 1))}
      />
    </>
  )
}
