import * as React from "react"
import { useSession } from "@/components/session/session-provider"
import { campDayRestricted, type CampId } from "@/lib/camp-data"

// Which of the given camps are restricted until their own camp day (migration 0054) for the signed-in person right now. A Super
// admin is never restricted. Memoized on a stable key: `camps` is often a fresh array every render, and an unstable result here
// would retrigger anything downstream that depends on it by reference (an effect, another memo) on every render.
export function useRestrictedCamps(camps: CampId[]): CampId[] {
  const { isSuperAdmin } = useSession()
  const key = camps.join(",")
  return React.useMemo(() => {
    const keptCamps = key === "" ? [] : (key.split(",") as CampId[])
    return isSuperAdmin ? [] : keptCamps.filter((camp) => campDayRestricted(camp))
  }, [key, isSuperAdmin])
}
