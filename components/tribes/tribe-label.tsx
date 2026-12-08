import { cn } from "@/lib/utils"

// A small round colour dot, for places that already show the name beside it. The colour is chosen by the admin, so it is data and not a design token.
export function TribeDot({ colour, className }: { colour: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-3 shrink-0 rounded-full border border-foreground/10", className)}
      style={{ backgroundColor: colour }}
    />
  )
}

// A tribe as it appears in lists: its colour dot, then its name in plain text. The name is always written, never the colour alone, so it still reads
// for someone who can't tell the colours apart.
export function TribeLabel({ name, colour, className }: { name: string; colour: string; className?: string }) {
  return (
    <span className={cn("inline-flex max-w-full items-center gap-2", className)}>
      <TribeDot colour={colour} />
      <span className="truncate">{name}</span>
    </span>
  )
}
