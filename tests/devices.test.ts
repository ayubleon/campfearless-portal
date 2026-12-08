import { describe, expect, it } from "vitest"

import { deviceKind, deviceName, devicePlatform, lastActiveText, placeText, shortDate } from "@/lib/devices"

// Account › Signed-in devices: the browser's description of itself becomes a name people recognise, and where it signed in from reads as a rough place.
const agents = {
  chromeOnMac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  safariOnIphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  chromeOnIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  safariOnIpad: "Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  edgeOnWindows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  samsungOnAndroid:
    "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
  firefoxOnLinux: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
  operaOnWindows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 OPR/115.0.0.0",
}

describe("naming a device", () => {
  it.each([
    [agents.chromeOnMac, "Chrome on Mac"],
    [agents.safariOnIphone, "Safari on iPhone"],
    [agents.chromeOnIphone, "Chrome on iPhone"],
    [agents.safariOnIpad, "Safari on iPad"],
    [agents.edgeOnWindows, "Edge on Windows"],
    [agents.samsungOnAndroid, "Samsung Internet on Android"],
    [agents.firefoxOnLinux, "Firefox on Linux"],
    [agents.operaOnWindows, "Opera on Windows"],
  ])("%s is %s", (agent, name) => {
    expect(deviceName(agent)).toBe(name)
  })

  it("says Unknown device when there is nothing to go on", () => {
    expect(deviceName("")).toBe("Unknown device")
    expect(deviceName("node-fetch/1.0")).toBe("Unknown device")
  })

  it("tells phones, tablets and computers apart for the icon", () => {
    expect(deviceKind(agents.safariOnIphone)).toBe("phone")
    expect(deviceKind(agents.samsungOnAndroid)).toBe("phone")
    expect(deviceKind(agents.safariOnIpad)).toBe("tablet")
    expect(deviceKind(agents.chromeOnMac)).toBe("computer")
  })
})

describe("the maker's mark on a device's icon", () => {
  it.each([
    [agents.chromeOnMac, "apple"],
    [agents.chromeOnIphone, "apple"],
    [agents.safariOnIpad, "apple"],
    [agents.edgeOnWindows, "windows"],
    [agents.samsungOnAndroid, "android"],
    [agents.firefoxOnLinux, null],
    ["", null],
  ])("%s gets %s", (agent, platform) => {
    expect(devicePlatform(agent)).toBe(platform)
  })
})

describe("when a device was last used, and when it signed in", () => {
  const now = new Date(2026, 11, 8, 15, 0)
  const before = (minutes: number) => new Date(now.getTime() - minutes * 60_000)

  it.each([
    [0, "Active now"],
    [1, "Active now"],
    [45, "Active 45 min ago"],
    [60, "Active 1 hour ago"],
    [5 * 60, "Active 5 hours ago"],
    [16 * 60, "Active yesterday"], // 11 PM the night before: under a day ago, but yesterday
    [2 * 24 * 60, "Active 2 days ago"],
    [6 * 24 * 60, "Active 6 days ago"],
    [7 * 24 * 60, "Active on 1 Dec"],
  ])("%i minutes ago reads %s", (minutes, text) => {
    expect(lastActiveText(before(minutes), now)).toBe(text)
  })

  it("gives the sign-in as a short date, with the year only when it isn't this year", () => {
    expect(shortDate(new Date(2026, 11, 5, 22, 19), now)).toBe("5 Dec")
    expect(shortDate(new Date(2025, 11, 5), now)).toBe("5 Dec 2025")
  })
})

describe("where a device was used from", () => {
  it("names the city and the country in full, as a hint", () => {
    expect(placeText("Nairobi", "KE")).toBe("Near Nairobi, Kenya")
    expect(placeText("", "UG")).toBe("Near Uganda")
    expect(placeText("Nakuru", "")).toBe("Near Nakuru")
  })

  it("says nothing when no location was noted", () => {
    expect(placeText("", "")).toBe("")
  })
})
