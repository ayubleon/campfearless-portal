import { EditionLineSkeleton } from "@/components/common/skeleton-parts"
import { Card, CardAction, CardContent, CardHeader } from "@/ui/card"
import { Skeleton } from "@/ui/skeleton"

// The table shows 20 payments to a page (pageSize in components/payments/payments.tsx), and a busy camp fills the page.
const paymentRows = 20

export function PaymentsSkeleton() {
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6" aria-busy="true" aria-label="Loading payments">
      <EditionLineSkeleton />
      <Card className="min-w-0">
        <CardHeader className="gap-1">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-full max-w-3xl" />
          <Skeleton className="h-4 w-full max-w-80" />
          <CardAction>
            <Skeleton className="h-(--control-h) w-36" />
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-(--control-h) w-full" />
            {/* On a phone the filters sit behind one Filters button; from md they are a row. */}
            <Skeleton className="h-(--control-h) w-24 md:hidden" />
            <div className="hidden flex-wrap gap-2 md:flex">
              {Array.from({ length: 5 }, (_, index) => (
                <Skeleton key={index} className="h-(--control-h) w-28" />
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-[70px] rounded-2xl" />
            ))}
          </div>
          <div className="overflow-hidden rounded-2xl border">
            <div className="h-9 border-b bg-muted/50" />
            {Array.from({ length: paymentRows }, (_, index) => (
              <div key={index} className="flex items-center gap-4 border-b px-4 py-3 last:border-b-0">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-36 flex-1" />
                <Skeleton className="hidden h-4 w-14 md:block" />
                <Skeleton className="hidden h-4 w-10 md:block" />
                <Skeleton className="hidden h-4 w-20 md:block" />
                <Skeleton className="h-4 w-12" />
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="h-7 w-20" />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-(--control-h) w-56" />
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
