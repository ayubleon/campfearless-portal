import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import "./globals.css"
import { SessionProvider } from "@/components/session/session-provider"
import { StyleProvider } from "@/components/layout/style-provider"
import { ThemeProvider } from "@/components/layout/theme-provider"
import { defaultPortalAccent, portalAccentScript } from "@/lib/portal-accent"
import { portalThemeScript } from "@/lib/portal-theme"
import { defaultPortalStyle, portalStyleScript } from "@/lib/portal-style"
import { EasterEggs } from "@/components/layout/easter-eggs"
import { PopupGlide } from "@/components/layout/popup-glide"
import { Toaster } from "@/ui/sonner"
import { TooltipProvider } from "@/ui/tooltip"

// Panton Black Caps is used for the CAMP FEARLESS name in the sidebar and for the registration title on the public site. Nothing else uses it.
const panton = localFont({ src: "./fonts/Panton-BlackCaps.otf", variable: "--font-panton", display: "swap" })

export const metadata: Metadata = {
  // Where the link-preview image is found when the link is shared.
  metadataBase: new URL(
    process.env.NODE_ENV === "production" ? `https://${process.env.NEXT_PUBLIC_PORTAL_SITE || "portal.campfearless.app"}` : "http://localhost:3000"
  ),
  title: { default: "Camp Fearless portal", template: "%s · Camp Fearless" },
  description: "Registration, check-in and payments for Camp Fearless.",
  // iPhone Safari turns anything that looks like a phone number into a call link before the page starts up, so the page no longer
  // matches what the server sent and the screen is rebuilt (the red "Issue" badge while developing). Numbers stay plain text.
  formatDetection: { telephone: false },
  icons: {
    icon: [
      {
        url: "/icon-light-32x32.png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icon-dark-32x32.png",
        media: "(prefers-color-scheme: dark)",
      },
    ],
    apple: "/apple-icon.png",
  },
}

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "white" },
    { media: "(prefers-color-scheme: dark)", color: "black" },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={panton.variable} data-portal-style={defaultPortalStyle} data-portal-accent={defaultPortalAccent} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: portalThemeScript }} />
        <script dangerouslySetInnerHTML={{ __html: portalStyleScript }} />
        <script dangerouslySetInnerHTML={{ __html: portalAccentScript }} />
      </head>
      <body className="antialiased">
        <ThemeProvider>
          <StyleProvider>
            <SessionProvider>
              <TooltipProvider>{children}</TooltipProvider>
            </SessionProvider>
            <Toaster />
            <EasterEggs />
            <PopupGlide />
          </StyleProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
