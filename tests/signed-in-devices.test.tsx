// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

// Account › Signed-in devices with the database connected: what my_sessions sends is shown as named devices with a rough place (never the IP address), the one in
// use is marked, a failed read says so and can be tried again, and the other devices can be signed out (Supabase Auth ends them, the audit log
// records it).
const fake = vi.hoisted(() => ({ rpcCall: vi.fn(), rpcOk: vi.fn(), signOut: vi.fn(), toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock("@/lib/supabase", () => ({ supabase: { auth: { signOut: fake.signOut } }, liveMode: true }))
vi.mock("sonner", () => ({ toast: fake.toast }))
vi.mock("@/lib/api", async (original) => ({ ...(await original<typeof import("@/lib/api")>()), rpcCall: fake.rpcCall, rpcOk: fake.rpcOk }))

import { SignedInDevices } from "@/components/account/signed-in-devices"

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

const session = (overrides: Record<string, unknown>) => ({
  id: "s1",
  userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  ip: "41.90.64.12",
  city: "",
  country: "",
  signedInAt: "2026-12-06T08:00:00.000Z",
  lastActiveAt: "2026-12-08T09:00:00.000Z",
  current: false,
  ...overrides,
})
const answer = {
  ok: true,
  sessions: [
    session({ id: "laptop", current: true, city: "Nairobi", country: "KE" }),
    session({
      id: "phone",
      lastActiveAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Version/18.1 Mobile/15E148 Safari/604.1",
    }),
  ],
}

describe("the devices you are signed in on", () => {
  it("lists each device with a rough place, says where the place comes from, and marks this one", async () => {
    fake.rpcCall.mockResolvedValue({ data: answer, error: null })
    render(<SignedInDevices />)
    expect(await screen.findByText("Chrome on Mac")).toBeTruthy()
    expect(screen.getByText("Your general area is estimated from your IP address.")).toBeTruthy()
    expect(screen.getByText("Safari on iPhone")).toBeTruthy()
    expect(screen.queryByText(/41\.90\.64\.12/)).toBeNull()
    expect(screen.getAllByText("This device")).toHaveLength(1)
    // Only the laptop has a noted location; the phone's line simply has none.
    expect(screen.getAllByText(/Near Nairobi, Kenya/)).toHaveLength(1)
    expect(screen.getByText(/Active now/)).toBeTruthy()
    expect(screen.getByText(/Active 3 days ago/)).toBeTruthy()
    expect(screen.getAllByText(/^Signed in \d{1,2} [A-Z][a-z]{2}/)).toHaveLength(2)
    expect(fake.rpcCall).toHaveBeenCalledWith("my_sessions")
  })

  it("says the read failed, and reads again on Try again", async () => {
    fake.rpcCall.mockResolvedValueOnce({ data: null, error: { message: "network down" } })
    render(<SignedInDevices />)
    expect(await screen.findByText("Failed to load your devices. Something went wrong on our end. Please try again.")).toBeTruthy()
    fake.rpcCall.mockResolvedValueOnce({ data: answer, error: null })
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(await screen.findByText("Chrome on Mac")).toBeTruthy()
  })

  it("treats an answer it can't read as a failure, not an empty list", async () => {
    fake.rpcCall.mockResolvedValue({ data: { ok: true, sessions: [{ id: "x" }] }, error: null })
    vi.spyOn(console, "error").mockImplementation(() => {})
    render(<SignedInDevices />)
    expect(await screen.findByText(/Failed to load your devices/)).toBeTruthy()
  })
})

describe("signing out the other devices", () => {
  const onlyThisDevice = { ok: true, sessions: [session({ id: "laptop", current: true })] }

  it("asks first, then signs out the others, records it, and shows what is left", async () => {
    fake.rpcCall.mockResolvedValueOnce({ data: answer, error: null }).mockResolvedValueOnce({ data: onlyThisDevice, error: null })
    fake.signOut.mockResolvedValue({ error: null })
    fake.rpcOk.mockResolvedValue({ ok: true })
    render(<SignedInDevices />)
    fireEvent.click(await screen.findByRole("button", { name: "Sign out other devices" }))
    expect(screen.getByText("1 other device")).toBeTruthy()
    expect(fake.signOut).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }))
    await vi.waitFor(() => expect(screen.queryByText("Safari on iPhone")).toBeNull())
    expect(fake.signOut).toHaveBeenCalledWith({ scope: "others" })
    expect(fake.rpcOk).toHaveBeenCalledWith("note_signed_out_other_devices", { devices: 1 })
    expect(fake.toast.success).toHaveBeenCalledWith("Other devices successfully signed out")
    expect(screen.queryByRole("button", { name: "Sign out other devices" })).toBeNull()
  })

  it("says so when the sign-out fails, and records nothing", async () => {
    fake.rpcCall.mockResolvedValue({ data: answer, error: null })
    fake.signOut.mockResolvedValue({ error: { message: "network down" } })
    render(<SignedInDevices />)
    fireEvent.click(await screen.findByRole("button", { name: "Sign out other devices" }))
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }))
    await vi.waitFor(() =>
      expect(fake.toast.error).toHaveBeenCalledWith("Failed to sign out your other devices. Something went wrong on our end. Please try again.")
    )
    expect(fake.rpcOk).not.toHaveBeenCalled()
  })

  it("has no sign-out button when this is the only device", async () => {
    fake.rpcCall.mockResolvedValue({ data: onlyThisDevice, error: null })
    render(<SignedInDevices />)
    expect(await screen.findByText("Chrome on Mac")).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Sign out other devices" })).toBeNull()
  })
})
