"use client"

import Link from "next/link"
import { usePortalStyle } from "@/components/layout/style-provider"
import { portalAccents, type PortalAccent } from "@/lib/portal-accent"
import { portalStyles, parsePortalStyle } from "@/lib/portal-style"
import { LookSwitch } from "@/components/layout/look-switch"
import { mayHavePhoto } from "@/lib/profile-photo"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

import { useSession } from "@/components/session/session-provider"
import { signInUsers } from "@/lib/session"
import { initialRoles } from "@/lib/staff"
import { IconDotsVertical, IconLogout } from "@tabler/icons-react"
import { HeartPulse, User } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/ui/dropdown-menu"
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/ui/sidebar"

const roleName = (roleId: string) => initialRoles.find((role) => role.id === roleId)?.name ?? ""

// What each button colour looks like as a circle. Plain is the theme's primary colour, so it is white in dark mode and black in light.
const accentSwatch: Record<PortalAccent, string> = {
  orange: "bg-camp-accent",
  blue: "bg-accent-blue",
  plain: "bg-primary",
}

export function NavUser({
  user,
}: {
  user: {
    name: string
    email: string
    avatar?: string
  }
}) {
  const { isMobile } = useSidebar()
  const { style, setStyle, accent, setAccent } = usePortalStyle()
  const { signInAs, signOut, live, photoUrl, can, isSuperAdmin } = useSession()
  const avatar = mayHavePhoto(can) ? (photoUrl ?? user.avatar) : user.avatar
  const initials =
    user.name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "U"

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground">
              <Avatar className={avatar ? undefined : "grayscale"}>
                {avatar && <AvatarImage src={avatar} alt={user.name} />}
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{user.name}</span>
                <span className="truncate text-xs text-muted-foreground">{user.email}</span>
              </div>
              <IconDotsVertical className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-2xl"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                <Avatar>
                  {avatar && <AvatarImage src={avatar} alt={user.name} />}
                  <AvatarFallback>{initials}</AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium text-foreground">{user.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{user.email}</span>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem asChild>
                <Link href="/account">
                  <User />
                  Account
                </Link>
              </DropdownMenuItem>
              {isSuperAdmin && (
                <DropdownMenuItem asChild>
                  <Link href="/system-health">
                    <HeartPulse />
                    System health
                  </Link>
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Appearance</DropdownMenuLabel>
              <LookSwitch label="Appearance" options={portalStyles} value={style} onChange={(id) => setStyle(parsePortalStyle(id))} />
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Button colour</DropdownMenuLabel>
              <div role="group" aria-label="Button colour" className="flex gap-1 px-1 pb-1">
                {portalAccents.map((option) => (
                  // Same as the looks: the menu stays open, so a colour can be tried on the page behind it.
                  <DropdownMenuItem
                    key={option.id}
                    role="menuitemradio"
                    aria-checked={accent === option.id}
                    aria-label={option.name}
                    title={option.name}
                    className="size-8 justify-center rounded-full p-0"
                    onSelect={(event) => {
                      event.preventDefault()
                      setAccent(option.id)
                    }}
                  >
                    <span
                      className={cn(
                        "size-5 rounded-full ring-offset-2 ring-offset-popover",
                        accentSwatch[option.id],
                        accent === option.id && "ring-1 ring-foreground"
                      )}
                    />
                  </DropdownMenuItem>
                ))}
              </div>
            </DropdownMenuGroup>
            {!live && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">View as (demo)</DropdownMenuLabel>
                  {signInUsers.map((person) => (
                    <DropdownMenuItem
                      key={person.id}
                      onSelect={() => {
                        signInAs(person.id)
                        toast.success(`Now viewing as ${person.name}`)
                      }}
                    >
                      <span className="flex min-w-0 flex-1 items-center justify-between gap-3">
                        <span className="truncate">{person.name}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{roleName(person.roleId)}</span>
                      </span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild onSelect={() => signOut()}>
              <Link href="/login">
                <IconLogout />
                Log out
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
