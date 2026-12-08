"use client"

import { FilterTrigger } from "@/components/common/filter-control"
import { runningCamps } from "@/lib/camp-data"
import { campusLabel } from "@/lib/campuses"
import { ApiError } from "@/lib/api"
import { liveMode } from "@/lib/supabase"
import { LoadingButton } from "@/components/common/loading-button"
import { useSession } from "@/components/session/session-provider"
import { codeConcerns } from "@/lib/mpesa-code"
import { useAction } from "@/lib/use-action"
import { EditionScope } from "@/components/common/edition-scope"
import { RestrictedCampsNotice, RestrictedTableMessage } from "@/components/common/restricted-camps-notice"
import { useRestrictedCamps } from "@/lib/use-restricted-camps"
import { StatementImportDialog } from "@/components/payments/statement-import"
import * as React from "react"
import { X } from "lucide-react"
import { IconSearch, IconUpload } from "@tabler/icons-react"
import { toast } from "sonner"
import { formatNumber } from "@/lib/format"
import { FiltersBar } from "@/components/common/filters-bar"
import { SortableHead } from "@/components/common/sortable-head"
import { TablePagination } from "@/components/common/table-pagination"
import { usePage } from "@/lib/use-page"
import { pageCount } from "@/lib/paging"
import { byNumber, byRank, byText, useSortedRows } from "@/lib/sort"
import { statusClass } from "@/lib/status"
import { useRowMotion } from "@/lib/use-row-motion"
import { cn } from "@/lib/utils"
import { softCardGradient } from "@/lib/card-gradient"
import { Badge } from "@/ui/badge"
import { Button } from "@/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog"
import { Input } from "@/ui/input"
import { RowPopover } from "@/components/common/row-popover"
import { Select, SelectContent, SelectItem } from "@/ui/select"
import { Skeleton } from "@/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table"
import { PaymentStatus, Payment, loadServerPayments, saveAmount, decideOnServer, buildPayments, checkOf, checkLabel, statusLabel } from "@/lib/payments-data"

// A small "Check code" badge beside a code that looks invented (lib/mpesa-code.ts). It opens a popover, not a tooltip, so it works on a tap. It is only a
// hint to check this payment against the paybill statement first: the code may still be genuine, and nothing is blocked.
function CodeConcern({ code, reasons }: { code: string; reasons: string[] }) {
  return (
    <RowPopover
      label={`Why ${code} needs checking`}
      trigger={
        <button
          type="button"
          aria-label={`Why ${code} needs checking`}
          className="ml-2 rounded-4xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Badge variant="outline" className={cn("cursor-pointer whitespace-nowrap", statusClass("Paused"))}>
            Check code
          </Badge>
        </button>
      }
    >
      <div className="flex flex-col gap-2">
        <strong>This code looks unusual</strong>
        <ul className="flex list-disc flex-col gap-1 pl-4 text-muted-foreground">
          {reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
        <p className="text-muted-foreground">It may still be real. Check it against the M-Pesa statement before you verify it.</p>
      </div>
    </RowPopover>
  )
}

export function PaymentsScreen() {
  const { canSeeCamp } = useSession()
  const running = runningCamps().filter((camp) => canSeeCamp(camp))
  const [loadedPayments, setPayments] = React.useState(buildPayments)
  // Before a camp's own camp day only a Super admin sees its payments. The server already leaves them out (migration 0066); this keeps the demo and a
  // list loaded earlier in step. A payment by a facilitator serving both camps stays until every running camp is waiting.
  const restrictedCamps = useRestrictedCamps(running)
  const everyCampRestricted = restrictedCamps.length > 0 && restrictedCamps.length === running.length
  const payments = React.useMemo(
    () => loadedPayments.filter((payment) => (payment.camp === "Both" ? !everyCampRestricted : !restrictedCamps.includes(payment.camp))),
    [loadedPayments, restrictedCamps, everyCampRestricted]
  )
  const [loaded, setLoaded] = React.useState(!liveMode)
  React.useEffect(() => {
    if (!liveMode) return
    loadServerPayments()
      .then(setPayments)
      .catch((error) => toast.error(error instanceof ApiError ? error.message : "Failed to load payments. Something went wrong on our end. Please try again."))
      .finally(() => setLoaded(true))
  }, [])
  const [query, setQuery] = React.useState("")
  const [camp, setCamp] = React.useState("all")
  const [campus, setCampus] = React.useState("all")
  const [kind, setKind] = React.useState("all")
  const [status, setStatus] = React.useState("all")
  const [codes, setCodes] = React.useState("all")
  const [verifying, setVerifying] = React.useState<Payment | null>(null)
  const [importing, setImporting] = React.useState(false)
  const [pageSize, setPageSize] = React.useState(20)

  const update = (id: string, patch: Partial<Payment>) =>
    setPayments((current) => current.map((payment) => (payment.id === id ? { ...payment, ...patch } : payment)))
  // Each change goes through the server call: the button shows its loading state and the row can't be changed twice.
  const { pending, run } = useAction()
  const [activeId, setActiveId] = React.useState<string | null>(null)
  const decide = async (payment: Payment, next: PaymentStatus, message: string, failedTo: string) => {
    setActiveId(payment.id)
    const ok = await run(async () => {
      if (liveMode) {
        // The amount typed is saved first, so the server checks the same number the screen shows.
        if (payment.status === "pending") await saveAmount(payment.id, payment.amount)
        await decideOnServer(payment.id, next)
      }
      update(payment.id, { status: next })
    }, failedTo)
    setActiveId(null)
    if (ok) toast.success(message)
  }

  // Fills the amounts found in an imported Safaricom statement. Verifying each one stays a separate, manual step.
  const applyStatement = async (entries: { id: string; paid: number }[]) => {
    const ok = await run(async () => {
      if (liveMode) await Promise.all(entries.map((entry) => saveAmount(entry.id, String(entry.paid))))
      setPayments((current) =>
        current.map((payment) => {
          const entry = entries.find((item) => item.id === payment.id)
          return entry && payment.status === "pending" ? { ...payment, amount: String(entry.paid) } : payment
        })
      )
    }, "import the statement")
    if (ok) toast.success("Statement successfully imported")
  }

  const statusMotion = useRowMotion(
    payments,
    (payment) => payment.id,
    (payment) => payment.status
  )
  const campusOptions = Array.from(new Set(payments.map((payment) => payment.campus))).sort((a, b) => a.localeCompare(b))
  // Why each code looks unusual (empty when nothing stands out), worked out against every other code on file.
  const concerns = React.useMemo(
    () =>
      new Map(
        payments.map((payment) => [
          payment.id,
          codeConcerns(
            payment.code,
            payments.filter((other) => other.id !== payment.id).map((other) => other.code)
          ),
        ])
      ),
    [payments]
  )
  // Payments closed at KES 0 are waivers (a waiver code covered them); they are listed on the Waivers screen, not here.
  const filtered = payments.filter(
    (payment) =>
      payment.expected > 0 &&
      `${payment.people.map((person) => person.name).join(" ")} ${payment.code} ${payment.registeredBy}`.toLowerCase().includes(query.trim().toLowerCase()) &&
      // A facilitator who serves Both camps is on the list of each.
      (camp === "all" || payment.camp === camp || payment.camp === "Both") &&
      (campus === "all" || payment.campus === campus) &&
      (kind === "all" || payment.kind === kind) &&
      (status === "all" || payment.status === status) &&
      (codes === "all" || (concerns.get(payment.id)?.length ?? 0) > 0)
  )

  // Heading clicks sort the list. Default: newest first, so the latest payment is at the top. Check groups the ones that need attention first.
  const statusRank = byRank(["pending", "flagged", "verified"])
  const checkRank = byRank(["enter", "short", "over", "matched"])
  const newest = (a: Payment, b: Payment) =>
    a.createdAt !== undefined && b.createdAt !== undefined ? b.createdAt - a.createdAt : Number(b.id.replace(/\D/g, "")) - Number(a.id.replace(/\D/g, ""))
  const {
    rows: sortedPayments,
    sort,
    toggle,
  } = useSortedRows<Payment>(
    filtered,
    {
      registered: (a, b) => byText(a.people[0]?.name ?? "", b.people[0]?.name ?? ""),
      kind: (a, b) => byRank(["Camper", "Facilitator"])(a.kind, b.kind),
      camp: (a, b) => byText(a.camp, b.camp),
      campus: (a, b) => byText(a.campus, b.campus),
      expected: (a, b) => byNumber(a.expected, b.expected),
      amount: (a, b) => byNumber(Number(a.amount || 0), Number(b.amount || 0)),
      check: (a, b) => checkRank(checkOf(a).kind, checkOf(b).kind),
      status: (a, b) => statusRank(a.status, b.status),
    },
    (a, b) => newest(a, b)
  )

  // Ten to fifty rows a page; a search, filter, sort or page-size change goes back to page 1.
  const [page, setPage] = usePage(JSON.stringify([query, camp, campus, kind, status, codes, sort, pageSize]))
  const currentPage = Math.min(page, pageCount(sortedPayments.length, pageSize))
  const pagedPayments = sortedPayments.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const verified = payments.filter((payment) => payment.expected > 0 && payment.status === "verified")
  const flaggedPeople = payments.filter((payment) => payment.status === "flagged").reduce((sum, payment) => sum + payment.people.length, 0)
  const verifiedTotal = verified.reduce((sum, payment) => sum + payment.expected, 0)
  const verifiedPeople = verified.reduce((sum, payment) => sum + payment.people.length, 0)
  const payingPeople = payments.filter((payment) => payment.expected > 0).reduce((sum, payment) => sum + payment.people.length, 0)
  const expectedTotal = payments.reduce((sum, payment) => sum + payment.expected, 0)

  if (everyCampRestricted) {
    return (
      <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6">
        <EditionScope>
          <div className="rounded-2xl border bg-muted/20 px-4 py-16">
            <RestrictedTableMessage camps={restrictedCamps} />
          </div>
        </EditionScope>
      </main>
    )
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6">
      <EditionScope>
        <RestrictedCampsNotice camps={restrictedCamps} message="Its payments aren't shown here until then." />
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Verify M-Pesa payments</CardTitle>
            <CardDescription>Enter the amount from each M-Pesa message, then verify it.</CardDescription>
            <CardAction>
              <Button type="button" onClick={() => setImporting(true)}>
                <IconUpload /> Import statement
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 2xl:flex-row 2xl:items-center">
              <div className="relative w-full max-w-md 2xl:min-w-48 2xl:flex-1">
                <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="border bg-input/50 pl-8"
                  aria-label="Search by name or M-Pesa code"
                  placeholder="Search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
              <FiltersBar
                sheetOnPhone
                active={[camp, campus, kind, status, codes].filter((value) => value !== "all").length}
                onReset={() => {
                  setCamp("all")
                  setCampus("all")
                  setKind("all")
                  setStatus("all")
                  setCodes("all")
                }}
              >
                {running.length > 1 && (
                  <Select value={camp} onValueChange={setCamp}>
                    <FilterTrigger aria-label="Camp" active={camp !== "all"} />
                    <SelectContent>
                      <SelectItem value="all">All camps</SelectItem>
                      <SelectItem value="MYF">MYF</SelectItem>
                      <SelectItem value="MYA">MYA</SelectItem>
                    </SelectContent>
                  </Select>
                )}
                <Select value={campus} onValueChange={setCampus}>
                  <FilterTrigger aria-label="Campus" active={campus !== "all"} />
                  <SelectContent>
                    <SelectItem value="all">All campuses</SelectItem>
                    {campusOptions.map((option) => (
                      <SelectItem key={option} value={option}>
                        {campusLabel(option)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={kind} onValueChange={setKind}>
                  <FilterTrigger aria-label="Type" active={kind !== "all"} />
                  <SelectContent>
                    <SelectItem value="all">All types</SelectItem>
                    <SelectItem value="Camper">Campers</SelectItem>
                    <SelectItem value="Facilitator">Facilitators</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={status} onValueChange={setStatus}>
                  <FilterTrigger aria-label="Status" active={status !== "all"} />
                  <SelectContent>
                    <SelectItem value="all">All statuses</SelectItem>
                    <SelectItem value="pending">Awaiting verification</SelectItem>
                    <SelectItem value="verified">Verified</SelectItem>
                    <SelectItem value="flagged">Flagged</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={codes} onValueChange={setCodes}>
                  <FilterTrigger aria-label="Codes" active={codes !== "all"} />
                  <SelectContent>
                    <SelectItem value="all">All codes</SelectItem>
                    <SelectItem value="check">Check code only</SelectItem>
                  </SelectContent>
                </Select>
              </FiltersBar>
            </div>

            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className={cn("rounded-2xl border bg-muted/20 px-4 py-3", softCardGradient)}>
                <div className="text-base font-semibold tabular-nums">{payingPeople}</div>
                <div className="text-sm text-muted-foreground">People paying</div>
              </div>
              <div className={cn("rounded-2xl border bg-muted/20 px-4 py-3", softCardGradient)}>
                <div className="text-base font-semibold tabular-nums">{verifiedPeople}</div>
                <div className="text-sm text-muted-foreground">Verified</div>
              </div>
              <div className={cn("rounded-2xl border bg-muted/20 px-4 py-3", softCardGradient)}>
                <div className="text-base font-semibold tabular-nums">{flaggedPeople}</div>
                <div className="text-sm text-muted-foreground">Flagged</div>
              </div>
              <div className={cn("rounded-2xl border bg-muted/20 px-4 py-3", softCardGradient)}>
                <div className="text-base font-semibold tabular-nums">
                  KES {formatNumber(verifiedTotal)} / KES {formatNumber(expectedTotal)}
                </div>
                <div className="text-sm text-muted-foreground">Verified of expected</div>
              </div>
            </div>

            <div className="-mx-(--card-spacing) overflow-x-auto border-y sm:mx-0 sm:rounded-2xl sm:border">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="whitespace-nowrap">M-Pesa code</TableHead>
                    <SortableHead label="Registered" sortKey="registered" sort={sort} onSort={toggle} />
                    <SortableHead label="Type" sortKey="kind" sort={sort} onSort={toggle} />
                    <SortableHead label="Camp" sortKey="camp" sort={sort} onSort={toggle} />
                    <SortableHead label="Campus" sortKey="campus" sort={sort} onSort={toggle} />
                    <SortableHead label="Expected" sortKey="expected" sort={sort} onSort={toggle} />
                    <SortableHead label="Amount on SMS" sortKey="amount" sort={sort} onSort={toggle} />
                    <SortableHead label="Check" sortKey="check" sort={sort} onSort={toggle} />
                    <SortableHead label="Status" sortKey="status" sort={sort} onSort={toggle} />
                    <TableHead className="whitespace-nowrap">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedPayments.map((payment) => {
                    const check = checkOf(payment)
                    const open = payment.status === "pending"
                    return (
                      <TableRow key={payment.id} className="hover:bg-muted/50">
                        <TableCell className="whitespace-nowrap">
                          <Badge variant="outline" className={cn("whitespace-nowrap tabular-nums", statusClass("Neutral"))}>
                            {payment.code}
                          </Badge>
                          {(concerns.get(payment.id)?.length ?? 0) > 0 && <CodeConcern code={payment.code} reasons={concerns.get(payment.id)!} />}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {payment.people.map((person) => (
                            <div key={person.name}>
                              {person.name} <span className="text-muted-foreground tabular-nums">({person.age})</span>
                            </div>
                          ))}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{payment.kind}</TableCell>
                        <TableCell className="whitespace-nowrap">{payment.camp}</TableCell>
                        <TableCell className="whitespace-nowrap">{campusLabel(payment.campus)}</TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">{formatNumber(payment.expected)}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Input
                            inputMode="numeric"
                            aria-label={`Amount on SMS for ${payment.code}`}
                            className="w-28 bg-input/50 tabular-nums"
                            disabled={!open}
                            value={payment.amount === "" ? "" : formatNumber(Number(payment.amount))}
                            onChange={(event) => update(payment.id, { amount: event.target.value.replace(/\D/g, "").slice(0, 7) })}
                            onBlur={() => {
                              if (liveMode && open)
                                saveAmount(payment.id, payment.amount).catch((error) =>
                                  toast.error(
                                    error instanceof ApiError ? error.message : "Failed to save the amount. Something went wrong on our end. Please try again."
                                  )
                                )
                            }}
                          />
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {check.kind === "enter" ? (
                            <span className="text-muted-foreground">Enter amount</span>
                          ) : (
                            <Badge
                              variant="outline"
                              className={cn("whitespace-nowrap", statusClass(check.kind === "matched" ? "Matched" : check.kind === "short" ? "Short" : "Over"))}
                            >
                              {checkLabel(check)}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {payment.status === "pending" ? (
                            <span className="text-muted-foreground">-</span>
                          ) : (
                            <Badge
                              variant="outline"
                              className={cn("whitespace-nowrap", statusClass(statusLabel[payment.status]), statusMotion.popping(payment.id) && "badge-pop")}
                            >
                              {statusLabel[payment.status]}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="flex justify-end gap-3">
                            {open ? (
                              check.kind === "matched" ? (
                                <Button type="button" onClick={() => setVerifying(payment)}>
                                  Verify
                                </Button>
                              ) : (
                                <LoadingButton
                                  type="button"
                                  variant="outline"
                                  pending={pending && activeId === payment.id}
                                  loadingLabel="Flagging..."
                                  disabled={pending}
                                  onClick={() => decide(payment, "flagged", "Payment successfully flagged", "flag the payment")}
                                >
                                  Flag
                                </LoadingButton>
                              )
                            ) : (
                              <LoadingButton
                                type="button"
                                variant="outline"
                                pending={pending && activeId === payment.id}
                                loadingLabel="Reopening..."
                                disabled={pending}
                                onClick={() => decide(payment, "pending", "Payment successfully reopened", "reopen the payment")}
                              >
                                Reopen
                              </LoadingButton>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                  {!loaded &&
                    Array.from({ length: 8 }, (_, row) => (
                      <TableRow key={`loading-${row}`} aria-busy="true">
                        {Array.from({ length: 10 }, (_, cell) => (
                          <TableCell key={cell}>
                            <Skeleton className="h-4 w-full min-w-12" />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  {loaded && filtered.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={10} className="h-24 text-center text-muted-foreground">
                        <span className="flex flex-col items-center gap-1">
                          No payments match these filters.
                          <Button
                            type="button"
                            variant="link"
                            className="h-auto p-0 text-sm"
                            onClick={() => {
                              setQuery("")
                              setCamp("all")
                              setCampus("all")
                              setKind("all")
                              setStatus("all")
                              setCodes("all")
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
            {sortedPayments.length > 0 && (
              <TablePagination page={currentPage} pageSize={pageSize} total={sortedPayments.length} onPage={setPage} onPageSize={setPageSize} />
            )}
          </CardContent>
        </Card>

        <StatementImportDialog
          open={importing}
          onOpenChange={setImporting}
          pending={pending}
          declared={payments.map((payment) => ({
            id: payment.id,
            code: payment.code,
            expected: payment.expected,
            status: payment.status,
            who: payment.people.map((person) => person.name).join(", "),
          }))}
          onApply={applyStatement}
        />

        <Dialog open={verifying !== null} onOpenChange={(open) => !open && setVerifying(null)}>
          <DialogContent showCloseButton={false} className="gap-0 sm:max-w-lg">
            <DialogHeader className="relative space-y-1 text-left">
              <DialogTitle className="text-base font-bold leading-none tracking-tight">Verify payment?</DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">
                <strong className="text-foreground">{verifying?.code}</strong> for {verifying?.people.map((person) => person.name).join(", ")} will be marked{" "}
                <strong className="text-foreground">Verified</strong> at KES {verifying ? formatNumber(verifying.expected) : 0}. You can reopen it later.
              </DialogDescription>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close verify payment"
                className="absolute right-0 top-0"
                onClick={() => setVerifying(null)}
              >
                <X className="size-4" />
              </Button>
            </DialogHeader>
            <DialogFooter className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:justify-stretch">
              <Button type="button" variant="outline" disabled={pending} onClick={() => setVerifying(null)}>
                Cancel
              </Button>
              <LoadingButton
                type="button"
                pending={pending}
                loadingLabel="Verifying..."
                onClick={async () => {
                  if (verifying) await decide(verifying, "verified", "Payment successfully verified", "verify the payment")
                  setVerifying(null)
                }}
              >
                Verify payment
              </LoadingButton>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </EditionScope>
    </main>
  )
}
