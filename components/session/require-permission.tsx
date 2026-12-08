"use client"

import * as React from "react"
import Link from "next/link"

import { useSession } from "@/components/session/session-provider"
import { Button } from "@/ui/button"
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/ui/card"

// Wraps a screen: a role without the permission sees this card instead of the screen (the sidebar hides the item too).
// The real server must refuse the same calls with a 403.
export function RequirePermission({ permission, children }: { permission: string; children: React.ReactNode }) {
  const { can } = useSession()
  return can(permission) ? <>{children}</> : <NoAccess />
}

// For a screen only the Super admin role may open, which is a role and not a permission someone can be given.
export function RequireSuperAdmin({ children }: { children: React.ReactNode }) {
  const { isSuperAdmin } = useSession()
  return isSuperAdmin ? <>{children}</> : <NoAccess />
}

function NoAccess() {
  const { user } = useSession()
  return (
    <main className="flex min-w-0 flex-1 flex-col gap-4 p-4 lg:p-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">You don&apos;t have access to this page</CardTitle>
          <CardDescription>The {user.role} role can&apos;t open it. Ask a Super admin if you need it.</CardDescription>
          <CardAction>
            <Button asChild>
              <Link href="/dashboard">Go to dashboard</Link>
            </Button>
          </CardAction>
        </CardHeader>
      </Card>
    </main>
  )
}
