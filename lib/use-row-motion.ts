import * as React from "react"

// How long a row keeps its leaving animation, and a status badge its pop, before the screen goes back to plain rows. Matches the CSS in globals.css.
const motionMs = 450
// A list that changes by more than this many rows at once (another edition loaded, a search typed) was replaced, not edited: nothing animates.
const maxLeavingRows = 3

type Ghost<T> = { row: T; index: number }

// Shows what changed in a table while it is on screen: a row that is removed (a cancelled registration, a deleted campus) stays for a moment, fades
// and folds away, and a status badge whose status changed pops in. It gets the rows as the data has them, before any search, filter or paging, so
// typing in a search box never counts as a removal. Use `rows` in place of the source, then mark each row with `leaving(id)` (class `row-leaving`)
// and its badge with `popping(id)` (class `badge-pop`). Nothing runs for rows that were already like that when the table appeared.
// Worked out while rendering (as React advises for state that follows a changed input); the timer only switches the motion off again.
export function useRowMotion<T>(source: T[], idOf: (row: T) => string, statusOf: (row: T) => string = () => "") {
  const key = source.map((row) => `${idOf(row)}:${statusOf(row)}`).join("|")
  // The statuses are remembered as they were: the status function reads the current data, so it cannot be asked about the previous rows later.
  const statusMap = (rows: T[]) => new Map(rows.map((row) => [idOf(row), statusOf(row)]))
  const [seen, setSeen] = React.useState({ key, rows: source, statuses: statusMap(source) })
  const [ghosts, setGhosts] = React.useState<Ghost<T>[]>([])
  const [popping, setPopping] = React.useState<ReadonlySet<string>>(new Set())

  if (seen.key !== key) {
    setSeen({ key, rows: source, statuses: statusMap(source) })
    const nowIds = new Set(source.map(idOf))
    const removed = seen.rows.flatMap((row, index) => (nowIds.has(idOf(row)) ? [] : [{ row, index }]))
    if (removed.length > 0 && removed.length <= maxLeavingRows && removed.length < seen.rows.length) {
      setGhosts([...ghosts.filter(({ row }) => !nowIds.has(idOf(row))), ...removed])
    }
    const changed = source.filter((row) => seen.statuses.has(idOf(row)) && seen.statuses.get(idOf(row)) !== statusOf(row)).map(idOf)
    if (changed.length > 0) setPopping(new Set([...popping, ...changed]))
  }

  React.useEffect(() => {
    if (ghosts.length === 0 && popping.size === 0) return
    const timer = setTimeout(() => {
      setGhosts([])
      setPopping(new Set())
    }, motionMs)
    return () => clearTimeout(timer)
  }, [ghosts, popping])

  const rows = [...source]
  const nowIds = new Set(rows.map(idOf))
  ghosts
    .filter(({ row }) => !nowIds.has(idOf(row)))
    .sort((a, b) => a.index - b.index)
    .forEach(({ row, index }) => rows.splice(Math.min(index, rows.length), 0, row))
  const leavingIds = new Set(ghosts.map(({ row }) => idOf(row)))
  return { rows, leaving: (id: string) => leavingIds.has(id) && !nowIds.has(id), popping: (id: string) => popping.has(id) }
}
