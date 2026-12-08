import { EditionLineSkeleton, TabsBarSkeleton } from "@/components/common/skeleton-parts"
import { Card, CardContent, CardHeader } from "@/ui/card"
import { Skeleton } from "@/ui/skeleton"

// The Discounted campers tab opens first and shows ten rows to a page.
const tableRows = 10

export function DiscountsSkeleton() {
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6" aria-busy="true" aria-label="Loading discounts">
      <EditionLineSkeleton />
      <TabsBarSkeleton tabs={2} />
      <Card className="min-w-0">
        <CardHeader className="gap-1">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-5 w-full max-w-96" />
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
            <Skeleton className="h-(--control-h) w-full max-w-md" />
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="h-(--control-h) w-28" />
              ))}
            </div>
          </div>
          <div className="overflow-hidden rounded-2xl border">
            <div className="h-10 border-b bg-muted/50" />
            {Array.from({ length: tableRows }, (_, index) => (
              <div key={index} className="flex h-[37px] items-center gap-4 border-b px-4 last:border-b-0">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-4 w-14" />
                <Skeleton className="hidden h-4 w-24 md:block" />
                <Skeleton className="ml-auto h-4 w-16" />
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
