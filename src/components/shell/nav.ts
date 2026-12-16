import {
  Activity,
  ClipboardList,
  FolderKanban,
  Gift,
  KeyRound,
  LayoutGrid,
  ListChecks,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import { COLLECTION_ENABLED } from "@/lib/features";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  soon?: boolean; // shown with a "Soon" tag; the page is a Coming soon placeholder
}

export const TOP_NAV: NavItem[] = [
  { href: "/", label: "Overview", icon: LayoutGrid },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/tasks", label: "Tasks", icon: ListChecks },
  { href: "/plans", label: "Plans", icon: ClipboardList },
  { href: "/progress", label: "Progress", icon: Activity },
  { href: "/team", label: "Team", icon: Users },
  { href: "/collection", label: "Collection", icon: Gift, soon: !COLLECTION_ENABLED },
];

export const RAIL_NAV: NavItem[] = [
  ...TOP_NAV,
  { href: "/settings/tokens", label: "API tokens", icon: KeyRound },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/settings") return pathname === "/settings";
  return pathname === href || pathname.startsWith(`${href}/`);
}
