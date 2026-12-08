import { TribeDot } from "@/components/tribes/tribe-label"
import { gapAcross, type TribeStanding } from "@/lib/tribes"
import { softCardGradient } from "@/lib/card-gradient"
import { cn } from "@/lib/utils"

// One card per tribe: its colour and name, how many campers it has, how they split into Female and Male campers, and how many have arrived. Choosing a card
// shows only that tribe's campers below; choosing it again shows everyone.
export function TribeCards({ tribes, selectedId, onSelect }: { tribes: TribeStanding[]; selectedId: string | null; onSelect: (id: string | null) => void }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3">
      {tribes.map((tribe) => {
        const selected = tribe.id === selectedId
        return (
          <li key={tribe.id}>
            <button
              type="button"
              aria-pressed={selected}
              aria-label={`${tribe.name}: ${tribe.girls + tribe.boys} campers`}
              onClick={() => onSelect(selected ? null : tribe.id)}
              className={cn(
                "flex h-full w-full flex-col gap-3 rounded-(--card-radius) border bg-card p-4 text-left transition-colors outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50",
                softCardGradient,
                selected && "border-foreground/40 bg-muted/50"
              )}
            >
              <span className="flex items-center gap-2 text-sm font-medium">
                <TribeDot colour={tribe.colour} className="size-4" />
                <span className="truncate">{tribe.name}</span>
              </span>
              <span className="text-3xl font-semibold tabular-nums">{tribe.girls + tribe.boys}</span>
              <span className="flex flex-col text-xs text-muted-foreground">
                <span>
                  {tribe.girls} Female · {tribe.boys} Male
                </span>
                <span>{tribe.arrived} arrived</span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

// One sentence telling the admin whether the tribes are even, so they don't have to compare the cards by eye.
export function balanceSentence(tribes: TribeStanding[]): { even: boolean; text: string } {
  const girlsGap = gapAcross(tribes.map((tribe) => tribe.girls))
  const boysGap = gapAcross(tribes.map((tribe) => tribe.boys))
  if (girlsGap <= 1 && boysGap <= 1) return { even: true, text: "The tribes are evenly balanced." }
  return {
    even: false,
    text: `Female campers differ by up to ${girlsGap} between tribes and Male campers by up to ${boysGap}. Rebalance now to even them out.`,
  }
}
