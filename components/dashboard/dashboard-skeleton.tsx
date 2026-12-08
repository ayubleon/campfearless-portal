import { EditionLineSkeleton, TabsBarSkeleton } from "@/components/common/skeleton-parts"
import { Card, CardContent, CardHeader } from "@/ui/card"
import { Skeleton } from "@/ui/skeleton"

// The roster shows ten campers a page.
const rosterRows = 10

function CardHeaderSkeleton() {
  return (
    <CardHeader>
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-4 w-56" />
    </CardHeader>
  )
}

function DonutCardSkeleton() {
  return (
    <Card className="min-w-0">
      <CardHeaderSkeleton />
      <CardContent>
        <div className="relative mx-auto flex h-56 w-full max-w-xs items-center justify-center">
          <Skeleton className="aspect-square h-[78%] rounded-full" />
        </div>
        <div className="flex flex-wrap justify-center gap-x-3 gap-y-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-3 w-20" />
        </div>
      </CardContent>
    </Card>
  )
}

export function DashboardSkeleton() {
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6" aria-busy="true" aria-label="Loading dashboard">
      <EditionLineSkeleton />
      <TabsBarSkeleton tabs={3} />
      <section className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_0.9fr]">
        <DonutCardSkeleton />
        <DonutCardSkeleton />
        <div className="sm:col-span-2 xl:col-span-1">
          <Card className="min-w-0 overflow-hidden">
            <CardHeaderSkeleton />
            <CardContent>
              <div className="flex flex-col gap-2">
                {Array.from({ length: 4 }, (_, index) => (
                  <Skeleton key={index} className="h-[70px] rounded-2xl" />
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
      <section className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 2 }, (_, index) => (
          <Card key={index} className="flex flex-col">
            <CardHeaderSkeleton />
            <CardContent className="mt-auto">
              <Skeleton className="h-(--control-h) w-full" />
            </CardContent>
          </Card>
        ))}
      </section>
      <Card>
        <CardHeaderSkeleton />
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <Skeleton className="h-(--control-h) max-w-md flex-1" />
            {/* Camp, Campus, Role and Status, wrapping onto a second line on a phone like the real ones. */}
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-(--control-h) w-28" />
              <Skeleton className="h-(--control-h) w-32" />
              <Skeleton className="h-(--control-h) w-24" />
              <Skeleton className="h-(--control-h) w-28" />
            </div>
          </div>
          {/* Edge to edge inside the card on a phone, like the roster table itself. */}
          <div className="-mx-(--card-spacing) overflow-hidden border-y sm:mx-0 sm:rounded-2xl sm:border">
            <div className="h-12 border-b bg-muted/50" />
            {Array.from({ length: rosterRows }, (_, index) => (
              <div key={index} className="flex items-center gap-4 border-b px-4 py-3 last:border-b-0">
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-24" />
                </div>
                <Skeleton className="hidden h-4 flex-1 md:block" />
                <Skeleton className="h-6 w-20 rounded-full" />
                <Skeleton className="h-(--control-h) w-24" />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-(--control-h) w-52" />
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
