// The devices someone is signed in on (Account). Supabase records each sign-in with the browser's own description of itself (the "user agent")
// and the IP address it last came from; this turns the description into a short name people recognise, such as "Chrome on Mac".

import { differenceInCalendarDays, format, isSameYear } from "date-fns"

// `city` and `country` (a two-letter code such as "KE") are roughly where the sign-in was last used from, empty when none has been noted.
export type SignedInDevice = {
  id: string
  userAgent: string
  ip: string
  city: string
  country: string
  signedInAt: Date
  lastActiveAt: Date
  current: boolean
}

// Checked in order: Edge, Opera and Samsung Internet also call themselves Chrome, and Chrome also calls itself Safari, so the more specific names come first.
const browsers: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, "Edge"],
  [/OPR\/|Opera/, "Opera"],
  [/SamsungBrowser/, "Samsung Internet"],
  [/Firefox|FxiOS/, "Firefox"],
  [/Chrome|CriOS/, "Chrome"],
  [/Safari/, "Safari"],
]
// iPhones and iPads say "like Mac OS X", and Android says Linux, so those come before Mac and Linux.
const systems: [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/CrOS/, "Chromebook"],
  [/Macintosh|Mac OS X/, "Mac"],
  [/Linux/, "Linux"],
]

const firstMatch = (text: string, names: [RegExp, string][]) => names.find(([pattern]) => pattern.test(text))?.[1]

export type DeviceKind = "phone" | "tablet" | "computer"
export function deviceKind(userAgent: string): DeviceKind {
  if (/iPad|Tablet/.test(userAgent)) return "tablet"
  if (/iPhone|Mobile|Android/.test(userAgent)) return "phone"
  return "computer"
}

// The maker's mark shown on the device icon, as on most apps' device pages, so devices are easy to tell apart at a glance. Others get none.
export type DevicePlatform = "apple" | "windows" | "android"
const platformOf: Record<string, DevicePlatform> = { iPhone: "apple", iPad: "apple", Mac: "apple", Windows: "windows", Android: "android" }
export const devicePlatform = (userAgent: string): DevicePlatform | null => platformOf[firstMatch(userAgent, systems) ?? ""] ?? null

export function deviceName(userAgent: string): string {
  const browser = firstMatch(userAgent, browsers)
  const system = firstMatch(userAgent, systems)
  if (browser && system) return `${browser} on ${system}`
  return browser ?? system ?? "Unknown device"
}

// When a device was last used, said the way people say it ("Active 45 min ago", "Active yesterday"), so it reads differently from the sign-in
// date under it and shows at a glance whether the device is still in use. Past a week it gives the day.
const justNowMinutes = 2
const minutesPerHour = 60
const hoursPerDay = 24
const daysPerWeek = 7
export function lastActiveText(lastActive: Date, now: Date): string {
  const minutes = Math.floor((now.getTime() - lastActive.getTime()) / 60_000)
  const hours = Math.floor(minutes / minutesPerHour)
  const days = differenceInCalendarDays(now, lastActive)
  if (minutes < justNowMinutes) return "Active now"
  if (minutes < minutesPerHour) return `Active ${minutes} min ago`
  if (hours < hoursPerDay && days === 0) return `Active ${hours} ${hours === 1 ? "hour" : "hours"} ago`
  if (days <= 1) return "Active yesterday"
  if (days < daysPerWeek) return `Active ${days} days ago`
  return `Active on ${shortDate(lastActive, now)}`
}

// Roughly where a device was used from, said as a hint ("Near Nairobi, Kenya", "Near Kenya"), or "" when unknown. Cloudflare works it out from
// the IP address, and mobile networks often appear to come from Nairobi, so it is never stated as fact.
const countryNames = new Intl.DisplayNames(["en"], { type: "region" })
export function placeText(city: string, country: string): string {
  const countryName = country ? (countryNames.of(country) ?? country) : ""
  const place = [city, countryName].filter(Boolean).join(", ")
  return place ? `Near ${place}` : ""
}

// "5 Dec", with the year only when it isn't this year ("5 Dec 2025").
export const shortDate = (date: Date, now: Date) => format(date, isSameYear(date, now) ? "d MMM" : "d MMM yyyy")

// Demo mode has no sign-ins to read, so the card shows these. "This device" is a fixed laptop rather than the real browser, so the page drawn on the
// server and the one in the browser match.
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60 * 1000)
export const demoDevices = (): SignedInDevice[] => [
  {
    id: "demo-this",
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    ip: "41.90.64.12",
    city: "Nairobi",
    country: "KE",
    signedInAt: minutesAgo(60 * 26),
    lastActiveAt: minutesAgo(0),
    current: true,
  },
  {
    id: "demo-phone",
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    ip: "41.90.64.12",
    city: "Nairobi",
    country: "KE",
    signedInAt: minutesAgo(60 * 50),
    lastActiveAt: minutesAgo(45),
    current: false,
  },
  {
    id: "demo-office",
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
    ip: "105.163.2.88",
    city: "Nakuru",
    country: "KE",
    signedInAt: minutesAgo(60 * 24 * 6),
    lastActiveAt: minutesAgo(60 * 24 * 2),
    current: false,
  },
  {
    id: "demo-android",
    userAgent: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    ip: "197.232.14.5",
    city: "Mombasa",
    country: "KE",
    signedInAt: minutesAgo(60 * 24 * 9),
    lastActiveAt: minutesAgo(60 * 24 * 5),
    current: false,
  },
]
