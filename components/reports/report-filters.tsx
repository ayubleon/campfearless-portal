"use client"

import { useSession } from "@/components/session/session-provider"
import { editionsLoaded, ensureEditionRecords } from "@/lib/hydrate"
import { liveMode } from "@/lib/supabase"
import * as React from "react"
import { toast } from "sonner"
import { currentEditionIds, editions, editionTitle } from "@/lib/editions"
import { FilterButton, FilterTrigger } from "@/components/common/filter-control"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/ui/dropdown-menu"
import { Select, SelectContent, SelectItem } from "@/ui/select"

const allCamperCamps: ("MYF" | "MYA")[] = ["MYF", "MYA"]

// The camps this person may see (the server enforces the same rule, migration 0053): the filters only offer these, so a Registrar
// who runs one camp is never shown the other as a choice. "Both" facilitators stay on offer since they serve the camp they can see.
export function useVisibleCamps() {
  const { canSeeCamp } = useSession()
  const camperCamps = allCamperCamps.filter((camp) => canSeeCamp(camp))
  return { camperCamps, facilitatorCamps: [...camperCamps, "Both"] }
}

// Reports open on the open edition; with none open, on the newest closed one so the first view isn't empty.
export const defaultEditionIds = () => (currentEditionIds.length > 0 ? [...currentEditionIds] : editions.length > 0 ? [editions[0].id] : [])

export function FilterSelect({
  value,
  onChange,
  label,
  all,
  options,
  labelOf = (option) => option,
}: {
  value: string
  onChange: (value: string) => void
  label: string
  all: string
  options: string[]
  labelOf?: (option: string) => string
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <FilterTrigger aria-label={label} active={value !== "all"} />
      <SelectContent>
        <SelectItem value="all">{all}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {labelOf(option)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

// "All camps", or the chosen ones joined: "MYF", "MYF and MYA".
export const campsTitle = (chosen: string[], all: string[]) =>
  chosen.length === all.length && all.length > 1 ? "All camps" : all.filter((camp) => chosen.includes(camp)).join(" and ")

// Pick one thing: "All camps" (the default) or a single camp, and the pick stays as chosen. The report still receives a list of camps, so "All camps" is every option.
const ALL_CAMPS = "all"

export function CampFilter({ value, options, onChange }: { value: string[]; options: string[]; onChange: (value: string[]) => void }) {
  const picked = value.length === 1 && options.length > 1 ? value[0] : ALL_CAMPS
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <FilterButton aria-label="Camp" active={options.length > 1 && value.length < options.length}>
          <span className="min-w-0 truncate">{campsTitle(value, options)}</span>
        </FilterButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={6} className="min-w-48">
        <DropdownMenuLabel>Show camps</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={picked} onValueChange={(next) => onChange(next === ALL_CAMPS ? options : [next])}>
          {options.length > 1 && <DropdownMenuRadioItem value={ALL_CAMPS}>All camps</DropdownMenuRadioItem>}
          {options.map((camp) => (
            <DropdownMenuRadioItem key={camp} value={camp}>
              {camp}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function EditionFilter({ value, onChange }: { value: string[]; onChange: (value: string[]) => void }) {
  const allChosen = value.length === editions.length
  const changedFromDefault = [...value].sort().join() !== defaultEditionIds().sort().join()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <FilterButton aria-label="Edition" active={changedFromDefault}>
          <span className="truncate">{value.length === 1 || allChosen ? editionTitle(value) : "Editions"}</span>
          {value.length > 1 && !allChosen && (
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground tabular-nums">
              {value.length}
            </span>
          )}
        </FilterButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" sideOffset={6} className="min-w-48">
        <DropdownMenuCheckboxItem
          checked={allChosen ? true : value.length > 0 ? "indeterminate" : false}
          onSelect={(event) => event.preventDefault()}
          onCheckedChange={() => onChange(allChosen ? defaultEditionIds() : editions.map((edition) => edition.id))}
        >
          All editions
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        {editions.map((edition) => (
          <DropdownMenuCheckboxItem
            key={edition.id}
            checked={value.includes(edition.id)}
            onSelect={(event) => event.preventDefault()}
            onCheckedChange={(checked) => {
              const next = checked ? [...value, edition.id] : value.filter((id) => id !== edition.id)
              if (next.length > 0) onChange(next)
            }}
          >
            {edition.name}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// A closed edition is read from the database only when it is picked in the Edition filter (the open edition is already here). Calls `onLoaded` when new
// records have arrived, and answers true while they are coming.
export function useEditionRecords(ids: string[], onLoaded: () => void): boolean {
  const key = ids.join(",")
  // The picked editions whose records have finished arriving (or failed): the screen shows loading until the current pick is among them.
  const [settledKey, setSettledKey] = React.useState<string | null>(null)
  const loading = liveMode && !editionsLoaded(ids) && settledKey !== key
  React.useEffect(() => {
    if (!liveMode || editionsLoaded(ids)) return
    let current = true
    ensureEditionRecords(ids)
      .then((changed) => {
        if (current && changed) onLoaded()
      })
      .catch(() => toast.error("Failed to load that edition. Something went wrong on our end. Please try again."))
      .finally(() => {
        if (current) setSettledKey(key)
      })
    return () => {
      current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `ids` and `onLoaded` are new on every render, so listing them would restart the read each time; `key` is the same editions as text and changes only when the pick does
  }, [key])
  return loading
}
