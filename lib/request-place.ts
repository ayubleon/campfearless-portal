// Where a visit to the portal roughly came from, as Cloudflare works it out from the IP address: a city ("Nairobi") and a two-letter country code
// ("KE"). Cloudflare marks addresses it can't place with "XX" and Tor with "T1"; neither is a country, so both count as unknown.
export type RequestPlace = { city: string; country: string }

const notCountries = new Set(["XX", "T1"])
const textOf = (value: unknown) => (typeof value === "string" ? value.trim() : "")

// `cf` is the request's Cloudflare details (getCloudflareContext().cf), or anything else when the portal isn't running on Cloudflare.
export function placeFromCloudflare(cf: unknown): RequestPlace | null {
  if (typeof cf !== "object" || cf === null) return null
  const city = textOf(Reflect.get(cf, "city"))
  const code = textOf(Reflect.get(cf, "country")).toUpperCase()
  const country = /^[A-Z]{2}$/.test(code) && !notCountries.has(code) ? code : ""
  return city || country ? { city, country } : null
}
