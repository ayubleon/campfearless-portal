import { Skeleton } from "@/ui/skeleton"

// The pieces several screens' outlines share, so each outline matches the real screen the same way.

// The "Edition: December 2026" line that opens the screens tied to the open edition (components/common/edition-scope.tsx).
export function EditionLineSkeleton() {
  return <Skeleton className="h-4 w-44" />
}

// The row of tabs that opens a screen. The real one is only as wide as its tab names, so the outline is given a width for the number of tabs.
export function TabsBarSkeleton({ tabs }: { tabs: 2 | 3 }) {
  return <Skeleton className={tabs === 2 ? "h-(--tabs-h) w-52 max-w-full" : "h-(--tabs-h) w-72 max-w-full"} />
}
