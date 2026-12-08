import { TabsBarSkeleton } from "@/components/common/skeleton-parts"
import { Card, CardAction, CardContent, CardHeader } from "@/ui/card"
import { Skeleton } from "@/ui/skeleton"

export function CampSetupSkeleton() {
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6" aria-busy="true" aria-label="Loading camp setup">
      <TabsBarSkeleton tabs={2} />
      <Card>
        <CardHeader>
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-full max-w-80" />
          <CardAction>
            <Skeleton className="h-(--control-h) w-28" />
          </CardAction>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex items-center justify-between gap-3">
            <Skeleton className="h-(--control-h) w-36" />
            <Skeleton className="h-4 w-28" />
          </div>
          {/* The editions are cards on a phone and a table from md, as on the page. */}
          <div className="flex flex-col gap-2 md:hidden">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="flex flex-col gap-2 rounded-2xl border p-3">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-5 w-14 rounded-full" />
              </div>
            ))}
          </div>
          <div className="hidden overflow-hidden rounded-2xl border md:block">
            <div className="h-9 border-b bg-muted/50" />
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="flex items-center gap-4 border-b px-4 py-3 last:border-b-0">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-5 w-14 rounded-full" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
