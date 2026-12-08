"use client"

import * as React from "react"
import Link from "next/link"
import { registerLogoClick } from "@/components/layout/easter-eggs"
import { usePathname } from "next/navigation"
import { useSession } from "@/components/session/session-provider"
import { sidebarSections } from "@/lib/sidebar-sections"
import { NavUser } from "@/components/layout/nav-user"
import { SidebarGlide } from "@/components/layout/sidebar-glide"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/ui/sidebar"

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname()
  const { can, user } = useSession()

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader className="px-4 py-5">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild className="h-auto gap-3 rounded-md p-0 hover:bg-transparent">
              <Link href="/dashboard">
                <span onClick={registerLogoClick} className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md bg-card p-1.5">
                  {/* Black with the flame and FEARLESS in the brand orange; in dark mode the black turns white and the orange stays. */}
                  {/* eslint-disable-next-line @next/next/no-img-element -- the logo is an SVG, which the image component does not resize anyway, and it has to appear at once without a loading flash */}
                  <img src="/camp-fearless-logo-color.svg" alt="Camp Fearless logo" className="h-full w-full object-contain dark:hidden" />
                  {/* eslint-disable-next-line @next/next/no-img-element -- same reason as the logo above */}
                  <img src="/camp-fearless-logo-color-dark.svg" alt="" aria-hidden="true" className="hidden h-full w-full object-contain dark:block" />
                </span>
                <span className="grid gap-0.5">
                  <span className="font-title text-base font-normal">CAMP FEARLESS</span>
                  <span className="text-xs font-normal text-muted-foreground">{user.role}</span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent className="px-2">
        <SidebarGlide
          activeKey={pathname}
          className="relative flex flex-col [&_[data-slot=sidebar-menu-button]]:relative [&_[data-slot=sidebar-menu-button]]:z-10"
        >
          {sidebarSections
            .map((section) => ({ ...section, items: section.items.filter((item) => !item.permission || can(item.permission)) }))
            .filter((section) => section.items.length > 0)
            .map((section) => (
              <SidebarGroup key={section.label || "dashboard"} className="py-2">
                {section.label && <SidebarGroupLabel className="px-2 pb-2 text-sm font-normal text-muted-foreground">{section.label}</SidebarGroupLabel>}
                <SidebarGroupContent>
                  <SidebarMenu>
                    {section.items.map((item) => (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                          asChild
                          isActive={pathname === item.url}
                          tooltip={item.title}
                          className="h-9 gap-3 rounded-lg px-2.5 text-sm font-medium hover:bg-transparent data-[active=true]:bg-transparent data-[active=true]:text-foreground data-[active=true]:hover:bg-transparent data-[active=true]:hover:text-foreground"
                        >
                          <Link href={item.url}>
                            <item.icon className="size-4" />
                            <span>{item.title}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            ))}
        </SidebarGlide>
      </SidebarContent>
      <SidebarFooter className="max-md:border-t">
        <NavUser user={{ name: user.name, email: user.role }} />
      </SidebarFooter>
    </Sidebar>
  )
}
