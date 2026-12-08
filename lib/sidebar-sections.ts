import {
  BadgePercent,
  CalendarDays,
  ClipboardList,
  GraphStar,
  History,
  LayoutDashboard,
  ReceiptText,
  UserGroup,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react"

type SidebarItem = { title: string; icon: LucideIcon; url: string; permission?: string }
type SidebarSection = { label: string; items: SidebarItem[] }

// The pages in the side panel, in order. Each item is shown only to roles with its permission (none listed: everyone signed in).
export const sidebarSections: SidebarSection[] = [
  {
    label: "",
    items: [{ title: "Dashboard", icon: LayoutDashboard, url: "/dashboard" }],
  },
  {
    label: "Set up",
    items: [
      { title: "Camp setup", icon: CalendarDays, url: "/camp-setup", permission: "edit-camp-setup" },
      { title: "Networks and campuses", icon: GraphStar, url: "/campuses-and-networks", permission: "manage-campuses" },
      { title: "Discounts", icon: BadgePercent, url: "/discounts", permission: "view-records" },
    ],
  },
  {
    label: "Operations",
    items: [
      { title: "Walk-in registration", icon: UserPlus, url: "/registration", permission: "register" },
      { title: "Payments", icon: ReceiptText, url: "/payments", permission: "verify-payments" },
      { title: "Tribes", icon: UserGroup, url: "/tribes", permission: "view-records" },
      { title: "Reports", icon: ClipboardList, url: "/reports", permission: "view-records" },
    ],
  },
  {
    label: "Admin",
    items: [
      { title: "Users and roles", icon: Users, url: "/users-and-roles", permission: "manage-users" },
      { title: "Audit log", icon: History, url: "/audit-log", permission: "view-audit-log" },
    ],
  },
]
