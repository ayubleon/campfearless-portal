import { TabsBarSkeleton } from "@/components/common/skeleton-parts"
import { Card, CardAction, CardContent, CardHeader } from "@/ui/card"
import { Skeleton } from "@/ui/skeleton"

// The report table shows twenty rows to a page.
const tableRows = 20
// The Campers report's filters (Edition, Camp, Network, Campus, Tribe, Status, Payment, Discount, Registration, Gender), sized like their labels.
const campersFilterWidths = ["w-36", "w-28", "w-32", "w-32", "w-24", "w-28", "w-32", "w-32", "w-36", "w-32"]

export function ReportsSkeleton() {
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6" aria-busy="true" aria-label="Loading reports">
      <TabsBarSkeleton tabs={3} />
      <Card className="min-w-0">
        <CardHeader className="gap-1">
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-5 w-full max-w-80" />
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Skeleton className="h-(--control-h) w-full max-w-md" />
          <div className="flex flex-wrap gap-2">
            {campersFilterWidths.map((width, index) => (
              <Skeleton key={index} className={`h-(--control-h) ${width}`} />
            ))}
          </div>
        </CardContent>
      </Card>
      <Card className="min-w-0">
        <CardHeader className="gap-1">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-5 w-full max-w-96" />
          <CardAction>
            <Skeleton className="h-(--control-h) w-32" />
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <Skeleton className="h-(--control-h) w-full max-w-md" />
            <Skeleton className="h-4 w-32" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-(--control-h) w-56" />
            <Skeleton className="h-(--control-h) w-32" />
          </div>
        </CardContent>
      </Card>
      <div className="overflow-hidden rounded-2xl border">
        <div className="h-10 border-b bg-muted/50" />
        {Array.from({ length: tableRows }, (_, index) => (
          <div key={index} className="flex h-[57px] items-center gap-4 border-b px-4 last:border-b-0">
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-24" />
            </div>
            <Skeleton className="hidden h-4 flex-1 md:block" />
            <Skeleton className="h-5 w-24 rounded-full" />
            <Skeleton className="h-4 w-10" />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-(--control-h) w-56" />
      </div>
    </main>
  )
}
