import { describe, expect, it } from "vitest"

import { placeFromCloudflare } from "@/lib/request-place"

// Cloudflare's own description of where a visit came from, turned into the city and country the devices card shows.
describe("where a visit came from", () => {
  it("takes the city and the two-letter country", () => {
    expect(placeFromCloudflare({ city: " Nairobi ", country: "ke", asn: 33771 })).toEqual({ city: "Nairobi", country: "KE" })
    expect(placeFromCloudflare({ country: "KE" })).toEqual({ city: "", country: "KE" })
  })

  it("treats unknown addresses, Tor and missing details as no place at all", () => {
    expect(placeFromCloudflare({ country: "XX" })).toBeNull()
    expect(placeFromCloudflare({ country: "T1" })).toBeNull()
    expect(placeFromCloudflare(undefined)).toBeNull()
    expect(placeFromCloudflare({ city: 42, country: "Kenya" })).toBeNull()
  })
})
