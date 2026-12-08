"use client"

import { FilterTrigger } from "@/components/common/filter-control"
import { useSession } from "@/components/session/session-provider"
import { EditCamperDialog, type EditDraft } from "@/components/people/edit-camper-dialog"
import { TablePagination } from "@/components/common/table-pagination"
import { usePage } from "@/lib/use-page"
import { pageCount } from "@/lib/paging"
import * as React from "react"
import { IconSearch } from "@tabler/icons-react"
import { byTime, dash, paymentLabel, registeredText } from "@/lib/report-format"
import { FiltersBar, activeFilters } from "@/components/common/filters-bar"
import { SortableHead } from "@/components/common/sortable-head"
import { byNumber, byRank, byText, useSortedRows } from "@/lib/sort"
import { SummaryTable } from "@/components/reports/summary-table"
import { campusSummary } from "@/lib/report-summaries"
import { allCampuses, campusLabel, campusesOfNetwork, filterCampuses, invitedCampus, networkNames, networkOfCampus } from "@/lib/campuses"
import { campers, facilitators as facilitatorRecords, fullName, paymentOf } from "@/lib/records"
import { runningCamps, type CampId } from "@/lib/camp-data"
import { useRestrictedCamps } from "@/lib/use-restricted-camps"
import { RestrictedCampsNotice } from "@/components/common/restricted-camps-notice"
import { discountGroups, discountOf } from "@/lib/registration-trend"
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
import { ColumnsMenu, EmptyReportRows, RowActionsMenu } from "@/components/reports/report-table-parts"

export type Camper = {
  id: string
  name: string
  age: number
  gender: "Male" | "Female"
  phone: string
  camp: "MYF" | "MYA"
  campus: string
  tribe: string // "-" when the camper has none yet
  church: string
  contactName: string
  contactPhone: string
  status: "Registered" | "Checked in" | "Checked out"
  medical: string
  baptism: "Yes" | "No"
  payment: "Verified" | "Awaiting verification" | "Flagged" | "Waived"
  mpesaCode: string
  discount: (typeof discountOptions)[number]
  discountText: string
  registeredAt: string
  registration: "Online" | "Walk-in"
  edition: string
}

// What a registration got off the fee: a code worth 100% (or an old waiver with no code) is waived, a code worth part of it is a part discount.
const discountOptions = discountGroups

const buildRoster = (): Camper[] =>
  campers.map((record) => {
    const payment = paymentOf(record)
    const discount = discountOf(record)
    return {
      id: record.id,
      name: fullName(record),
      age: record.age,
      gender: record.gender,
      phone: record.phone,
      camp: record.camp,
      campus: record.campus,
      tribe: record.tribe ?? "-",
      church: record.church,
      contactName: fullName(record.contact),
      contactPhone: record.contact.phone,
      status: record.status,
      medical: dash(record.medical),
      baptism: record.baptised ? "Yes" : "No",
      payment: record.waiver ? "Waived" : payment ? paymentLabel[payment.status] : "Waived",
      // A camper waived with a discount code has no payment: the records carry the waiver code they used instead.
      mpesaCode: payment?.code ?? record.mpesaCode ?? "",
      discount: discount.group,
      discountText: discount.text,
      registeredAt: record.registeredAt ?? "",
      registration: record.channel,
      edition: record.editionId,
    }
  })

// The campers report reads: Camper (with the phone number under the name), then these, in this order.
export const columns = [
  { id: "age", label: "Age" },
  { id: "gender", label: "Gender" },
  { id: "camp", label: "Camp" },
  { id: "campus", label: "Campus" },
  { id: "tribe", label: "Tribe" },
  { id: "church", label: "Church or organisation" },
  { id: "status", label: "Status" },
  { id: "payment", label: "Payment" },
  { id: "discount", label: "Discount" },
  { id: "mpesaCode", label: "M-Pesa code" },
  { id: "registeredAt", label: "Reg date" },
  { id: "baptism", label: "Baptism" },
  { id: "medical", label: "Medical or special needs" },
  { id: "contact", label: "Emergency contact" },
] as const

type ColumnId = (typeof columns)[number]["id"]

const defaultColumns: ColumnId[] = ["age", "gender", "camp", "campus", "status", "baptism", "medical", "contact"]

export type Filters = {
  camps: string[]
  network: string
  gender: string
  campus: string
  tribe: string
  payment: string
  discount: string
  status: string
  registration: string
  template: string
  editions: string[]
}

const emptyFilters = (camps: string[]): Filters => ({
  camps,
  network: "all",
  gender: "all",
  campus: "all",
  tribe: "all",
  payment: "all",
  discount: "all",
  status: "all",
  registration: "all",
  template: "none",
  editions: defaultEditionIds(),
})

// Templates set filters and columns for the lists people print most often.
const templates: { id: string; label: string; filters: Partial<Filters>; columns: ColumnId[]; match?: (camper: Camper) => boolean; summary?: boolean }[] = [
  {
    id: "medical",
    label: "Medical and special needs",
    filters: {},
    columns: ["age", "gender", "camp", "campus", "medical", "contact"],
    match: (camper) => camper.medical !== "-",
  },
  {
    id: "baptism",
    label: "Baptism candidates",
    filters: {},
    columns: ["age", "gender", "camp", "campus", "baptism"],
    match: (camper) => camper.baptism === "Yes",
  },
  { id: "not-arrived", label: "Not yet checked in", filters: { status: "Registered" }, columns: ["camp", "campus", "status", "payment", "contact"] },
  {
    id: "discounted",
    label: "Discounted campers",
    filters: {},
    columns: ["camp", "campus", "status", "payment", "discount"],
    match: (camper) => camper.discount !== "No discount",
  },
  { id: "flagged-payments", label: "Flagged payments", filters: { payment: "Flagged" }, columns: ["camp", "campus", "payment", "mpesaCode", "contact"] },
  // Counts instead of a list: how many campers each campus brought to MYF and MYA, then the facilitators per campus.
  { id: "campus-numbers", label: "Campus numbers (MYF, MYA, total)", filters: {}, columns: ["camp", "campus"], summary: true },
]

function autoTitle(filters: Filters, allCamps: string[]) {
  const template = templates.find((item) => item.id === filters.template)
  const parts = [
    campsTitle(filters.camps, allCamps),
    filters.gender !== "all" && filters.gender.toLowerCase(),
    filters.network !== "all" && `in the ${filters.network} network`,
    filters.campus !== "all" && (filters.campus === invitedCampus ? "from outside Mavuno" : `at ${filters.campus}`),
    filters.registration !== "all" && filters.registration.toLowerCase(),
    filters.payment !== "all" && filters.payment.toLowerCase(),
    filters.discount !== "all" &&
      (filters.discount === "No discount" ? "without a discount" : filters.discount === "Part discount" ? "with a part discount" : "with a 100% discount"),
    filters.status !== "all" && filters.status.toLowerCase(),
    template && `· ${template.label.toLowerCase()}`,
  ].filter(Boolean)
  return `${parts.join(" ")} ${editionTitle(filters.editions)}`
}

// Until sign-in exists, the signed-in user is hardcoded like the sidebar's.

export function CampersReport({ loaded }: { loaded: number }) {
  const [version, setVersion] = React.useState(0)
  const [fetched, setFetched] = React.useState(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- version, loaded and fetched are counters raised on purpose to rebuild the rows from the shared lists; they are never read inside
  const roster = React.useMemo(() => buildRoster(), [version, loaded, fetched])
  const [editing, setEditing] = React.useState<EditDraft | null>(null)
  const [query, setQuery] = React.useState("")
  const { camperCamps } = useVisibleCamps()
  const [filters, setFilters] = React.useState<Filters>(emptyFilters(camperCamps))
  const [visible, setVisible] = React.useState<ColumnId[]>(defaultColumns)
  const [title, setTitle] = React.useState(autoTitle(emptyFilters(camperCamps), camperCamps))
  const [titleEdited, setTitleEdited] = React.useState(false)
  const loadingEditions = useEditionRecords(filters.editions, () => setFetched((current) => current + 1))
  const [pageSize, setPageSize] = React.useState(20)
  // A restricted camp's campers aren't sent to this screen at all (migration 0054), like the dashboard roster. Only the open
  // edition's running camps can be restricted, so a closed edition's campers are never affected.
  const restrictedCamps = useRestrictedCamps(runningCamps())

  const template = templates.find((item) => item.id === filters.template)
  const matchesFilters = (camper: Camper) =>
    `${camper.name} ${camper.phone} ${camper.contactPhone} ${camper.mpesaCode}`.toLowerCase().includes(query.trim().toLowerCase()) &&
    filters.editions.includes(camper.edition) &&
    filters.camps.includes(camper.camp) &&
    (filters.gender === "all" || camper.gender === filters.gender) &&
    (filters.network === "all" || networkOfCampus(camper.campus) === filters.network) &&
    (filters.campus === "all" || camper.campus === filters.campus) &&
    (filters.tribe === "all" || camper.tribe === filters.tribe) &&
    (filters.payment === "all" || camper.payment === filters.payment) &&
    (filters.discount === "all" || camper.discount === filters.discount) &&
    (filters.status === "all" || camper.status === filters.status) &&
    (filters.registration === "all" || camper.registration === filters.registration) &&
    (!template?.match || template.match(camper))
  const tribeNames = Array.from(new Set(roster.map((camper) => camper.tribe).filter((name) => name !== "-"))).sort((a, b) => a.localeCompare(b))
  const isRestricted = (camper: Camper) => restrictedCamps.includes(camper.camp as CampId) && currentEditionIds.includes(camper.edition)
  // Whether the filters alone (ignoring the restriction) would still show nobody, so the empty table can tell the two apart.
  const matchesWithoutRestriction = roster.filter(matchesFilters)
  const rows = matchesWithoutRestriction.filter((camper) => !isRestricted(camper))

  // Heading clicks sort the list, and the preview, the printout and the CSV follow it. Default: A to Z by first name.
  const hasNote = (value: string) => (value !== "-" ? 0 : 1)
  const statusRank = byRank(["Registered", "Checked in", "Checked out"])
  const paymentRank = byRank(["Flagged", "Awaiting verification", "Verified", "Waived"])
  const {
    rows: sortedRows,
    sort,
    toggle,
  } = useSortedRows<Camper>(
    rows,
    {
      camper: (a, b) => byText(a.name, b.name),
      age: (a, b) => byNumber(a.age, b.age),
      gender: (a, b) => byText(a.gender, b.gender),
      contact: (a, b) => byText(a.contactName, b.contactName),
      camp: (a, b) => byText(a.camp, b.camp),
      campus: (a, b) => byText(a.campus, b.campus),
      tribe: (a, b) => byText(a.tribe === "-" ? "~" : a.tribe, b.tribe === "-" ? "~" : b.tribe),
      church: (a, b) => byText(a.church || "~", b.church || "~"),
      edition: (a, b) => editionRank(a.edition) - editionRank(b.edition),
      status: (a, b) => statusRank(a.status, b.status),
      payment: (a, b) => paymentRank(a.payment, b.payment),
      discount: (a, b) => byRank([...discountOptions])(a.discount, b.discount) || byText(a.discountText, b.discountText),
      mpesaCode: (a, b) => byText(a.mpesaCode || "~", b.mpesaCode || "~"),
      registeredAt: (a, b) => byTime(a.registeredAt, b.registeredAt),
      medical: (a, b) => hasNote(a.medical) - hasNote(b.medical) || byText(a.medical, b.medical),
      baptism: (a, b) => byRank(["Yes", "No"])(a.baptism, b.baptism),
    },
    (a, b) => byText(a.name, b.name)
  )

  const updateFilters = (patch: Partial<Filters>) => {
    const next = { ...filters, ...patch }
    setFilters(next)
    if (!titleEdited) setTitle(autoTitle(next, camperCamps))
  }
  const applyTemplate = (id: string) => {
    const chosen = templates.find((item) => item.id === id)
    if (!chosen) {
      updateFilters({ template: "none" })
      setVisible(defaultColumns)
      return
    }
    updateFilters({ ...emptyFilters(camperCamps), camps: filters.camps, editions: filters.editions, ...chosen.filters, template: id })
    setVisible(chosen.columns)
  }
  const reset = () => {
    setQuery("")
    setFilters(emptyFilters(camperCamps))
    setVisible(defaultColumns)
    setTitle(autoTitle(emptyFilters(camperCamps), camperCamps))
    setTitleEdited(false)
  }
  const { can } = useSession()
  // Medical details and special needs are only for roles that may view them.
  const medicalHidden = (id: string) => !can("view-medical") && id === "medical"
  const show = (id: ColumnId) => visible.includes(id) && !medicalHidden(id)
  const multiEdition = filters.editions.length > 1
  const [previewing, setPreviewing] = React.useState(false)
  const cell = (camper: Camper, id: ColumnId) =>
    ({
      age: String(camper.age),
      gender: camper.gender,
      contact: `${camper.contactName}\n${camper.contactPhone}`,
      camp: camper.camp,
      campus: campusLabel(camper.campus),
      tribe: camper.tribe,
      church: camper.church || "-",
      status: camper.status,
      payment: camper.payment,
      discount: camper.discountText,
      mpesaCode: camper.mpesaCode || "-",
      registeredAt: registeredText(camper.registeredAt),
      medical: camper.medical,
      baptism: camper.baptism,
    })[id]
  const shownColumns = columns.filter((column) => show(column.id))
  // The campus numbers template counts the campers the filters leave, and the facilitators of the same editions.
  const campusNumbers = template?.summary
    ? campusSummary(
        rows,
        facilitatorRecords.filter((record) => filters.editions.includes(record.editionId)),
        allCampuses,
        invitedCampus,
        ["MYF", "MYA"]
      )
    : null
  const printData: PrintData = {
    title: title,
    edition: editionTitle(filters.editions),
    camp: campsTitle(filters.camps, camperCamps),
    filters: describeFilters(
      [
        ["Network", filters.network],
        ["Gender", filters.gender],
        ["Campus", filters.campus],
        ["Tribe", filters.tribe],
        ["Payment", filters.payment],
        ["Discount", filters.discount],
        ["Status", filters.status],
        ["Registration", filters.registration],
      ],
      query,
      template?.label
    ),
    columns: campusNumbers ? campusNumbers.columns : ["Camper", ...(multiEdition ? ["Edition"] : []), ...shownColumns.map((column) => column.label)],
    rows: campusNumbers
      ? campusNumbers.rows.map((row) => row.cells)
      : sortedRows.map((camper) => [
          `${camper.name}\n${camper.phone || "-"}`,
          ...(multiEdition ? [editionLabel(camper.edition)] : []),
          ...shownColumns.map((column) => cell(camper, column.id)),
        ]),
    footer: "Confidential. Contains personal data including minors. Handle under the Data Protection Act.",
  }

  // The page shows ten to fifty rows at a time; the printout, PDF, Excel and CSV below use every row that matches the filters.
  const [page, setPage] = usePage(JSON.stringify([query, filters, sort, pageSize]))
  const currentPage = Math.min(page, pageCount(sortedRows.length, pageSize))
  const pagedRows = sortedRows.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  return (
    <>
      <Card className="min-w-0 print:hidden">
        <CardHeader>
          <CardTitle className="text-base">Camp roster & status monitor</CardTitle>
          <CardDescription>Filter, review and print camper records.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="relative max-w-md">
            <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="border bg-input/50 pl-8"
              aria-label="Search by name, phone, M-Pesa code"
              placeholder="Search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <FiltersBar active={activeFilters(filters, emptyFilters(camperCamps))} onReset={reset}>
            <EditionFilter value={filters.editions} onChange={(editions) => updateFilters({ editions })} />
            <CampFilter value={filters.camps} options={camperCamps} onChange={(camps) => updateFilters({ camps })} />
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
            <FilterSelect label="Tribe" value={filters.tribe} onChange={(tribe) => updateFilters({ tribe })} all="All tribes" options={tribeNames} />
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
              label="Discount"
              value={filters.discount}
              onChange={(discount) => updateFilters({ discount })}
              all="All discounts"
              options={[...discountOptions]}
            />
            <FilterSelect
              label="Registration"
              value={filters.registration}
              onChange={(registration) => updateFilters({ registration })}
              all="All registrations"
              options={["Online", "Walk-in"]}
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

      {rows.length > 0 && matchesWithoutRestriction.length > rows.length && (
        <RestrictedCampsNotice camps={restrictedCamps} message="Its campers aren't shown here until then." />
      )}
      <TitleCard
        title={title}
        onTitle={(value) => {
          setTitle(value)
          setTitleEdited(true)
        }}
        count={rows.length}
        total={roster.length}
        onPreview={() => setPreviewing(true)}
      >
        <Select value={filters.template} onValueChange={applyTemplate}>
          <FilterTrigger aria-label="Report template" />
          <SelectContent>
            <SelectItem value="none">No report template</SelectItem>
            {templates
              .filter((item) => can("view-medical") || item.id !== "medical")
              .map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.label}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
        <ColumnsMenu columns={columns} visible={visible} setVisible={setVisible} isHidden={medicalHidden} />
      </TitleCard>
      <PrintPreview open={previewing} data={printData} onClose={() => setPreviewing(false)} />

      {campusNumbers ? (
        <SummaryTable columns={campusNumbers.columns} rows={campusNumbers.rows} />
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border print:hidden">
            <Table>
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <SortableHead label="Camper" sortKey="camper" sort={sort} onSort={toggle} />
                  {multiEdition && <SortableHead label="Edition" sortKey="edition" sort={sort} onSort={toggle} />}
                  {show("age") && <SortableHead label="Age" sortKey="age" sort={sort} onSort={toggle} className="text-center" centred />}
                  {show("gender") && <SortableHead label="Gender" sortKey="gender" sort={sort} onSort={toggle} />}
                  {show("camp") && <SortableHead label="Camp" sortKey="camp" sort={sort} onSort={toggle} />}
                  {show("campus") && <SortableHead label="Campus" sortKey="campus" sort={sort} onSort={toggle} />}
                  {show("tribe") && <SortableHead label="Tribe" sortKey="tribe" sort={sort} onSort={toggle} />}
                  {show("church") && <SortableHead label="Church or organisation" sortKey="church" sort={sort} onSort={toggle} />}
                  {show("status") && <SortableHead label="Status" sortKey="status" sort={sort} onSort={toggle} />}
                  {show("payment") && <SortableHead label="Payment" sortKey="payment" sort={sort} onSort={toggle} />}
                  {show("discount") && <SortableHead label="Discount" sortKey="discount" sort={sort} onSort={toggle} />}
                  {show("mpesaCode") && <SortableHead label="M-Pesa code" sortKey="mpesaCode" sort={sort} onSort={toggle} />}
                  {show("registeredAt") && <SortableHead label="Reg date" sortKey="registeredAt" sort={sort} onSort={toggle} />}
                  {show("baptism") && <SortableHead label="Baptism" sortKey="baptism" sort={sort} onSort={toggle} className="text-center" centred />}
                  {show("medical") && <SortableHead label="Medical or special needs" sortKey="medical" sort={sort} onSort={toggle} />}
                  {show("contact") && <SortableHead label="Emergency contact" sortKey="contact" sort={sort} onSort={toggle} />}
                  <TableHead className="w-10 print:hidden">
                    <span className="sr-only">More actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedRows.map((camper) => (
                  <TableRow key={camper.id} className="hover:bg-muted/50">
                    <TableCell className="whitespace-nowrap">
                      <div className="font-medium">{camper.name}</div>
                      <div className="text-muted-foreground tabular-nums">{camper.phone || "-"}</div>
                    </TableCell>
                    {multiEdition && <TableCell className="whitespace-nowrap">{editionLabel(camper.edition)}</TableCell>}
                    {show("age") && <TableCell className="whitespace-nowrap text-center tabular-nums">{camper.age}</TableCell>}
                    {show("gender") && <TableCell className="whitespace-nowrap">{camper.gender}</TableCell>}
                    {show("camp") && <TableCell className="whitespace-nowrap">{camper.camp}</TableCell>}
                    {show("campus") && <TableCell className="whitespace-nowrap">{campusLabel(camper.campus)}</TableCell>}
                    {show("tribe") && (
                      <TableCell className={cn("whitespace-nowrap", camper.tribe === "-" && "text-muted-foreground")}>{camper.tribe}</TableCell>
                    )}
                    {show("church") && (
                      <TableCell className={cn("whitespace-nowrap", !camper.church && "text-muted-foreground")}>{camper.church || "-"}</TableCell>
                    )}
                    {show("status") && (
                      <TableCell className="whitespace-nowrap">
                        <Badge variant="outline" className={cn("whitespace-nowrap", statusClass(camper.status))}>
                          {camper.status}
                        </Badge>
                      </TableCell>
                    )}
                    {show("payment") && <TableCell className="whitespace-nowrap">{camper.payment}</TableCell>}
                    {show("discount") && (
                      <TableCell className={cn("whitespace-nowrap tabular-nums", camper.discountText === "-" && "text-muted-foreground")}>
                        {camper.discountText}
                      </TableCell>
                    )}
                    {show("mpesaCode") && (
                      <TableCell className={cn("whitespace-nowrap tabular-nums", !camper.mpesaCode && "text-muted-foreground")}>
                        {camper.mpesaCode || "-"}
                      </TableCell>
                    )}
                    {show("registeredAt") && (
                      <TableCell className={cn("whitespace-nowrap tabular-nums", !camper.registeredAt && "text-muted-foreground")}>
                        {registeredText(camper.registeredAt)}
                      </TableCell>
                    )}
                    {show("baptism") && <TableCell className="whitespace-nowrap text-center">{camper.baptism}</TableCell>}
                    {show("medical") && (
                      <TableCell className={cn("min-w-28 max-w-40 whitespace-normal wrap-anywhere", camper.medical === "-" && "text-muted-foreground")}>
                        {camper.medical}
                      </TableCell>
                    )}
                    {show("contact") && (
                      <TableCell className="whitespace-nowrap">
                        <div>{camper.contactName}</div>
                        <div className="text-muted-foreground tabular-nums">{camper.contactPhone}</div>
                      </TableCell>
                    )}
                    <RowActionsMenu
                      name={camper.name}
                      onEdit={
                        can("edit-campers") && currentEditionIds.includes(camper.edition)
                          ? () => {
                              const record = campers.find((entry) => entry.id === camper.id)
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
                    nothingMatches={matchesWithoutRestriction.length === 0}
                    noun="campers"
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
      <EditCamperDialog
        draft={editing}
        subject={editing ? { role: "Camper", camp: campers.find((item) => item.id === editing.id)?.camp ?? "MYF" } : null}
        onClose={() => setEditing(null)}
        onSaved={(saved) => void applyEdit(campers, saved).then(() => setVersion((current) => current + 1))}
      />
    </>
  )
}
