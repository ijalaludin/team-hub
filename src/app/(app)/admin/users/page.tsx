import Link from "next/link";
import { ShieldOff } from "lucide-react";
import { ScrollMotion } from "@/components/motion/ScrollMotion";
import { AdminUsers } from "@/components/admin/AdminUsers";
import { Card } from "@/components/ui/Card";
import { getSessionUser } from "@/server/auth/session";
import { isTeamLead, listAdminUsers } from "@/server/services/users";

export const dynamic = "force-dynamic";
export const metadata = { title: "Users · TeamHub" };

export default async function AdminUsersPage() {
  const me = await getSessionUser();

  if (!isTeamLead(me)) {
    return (
      <div className="flex flex-col gap-6">
        <header>
          <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">Users</h1>
        </header>
        <Card className="max-w-xl">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <ShieldOff className="size-5" strokeWidth={1.75} aria-hidden="true" />
            Team Leads only
          </h2>
          <p className="mt-2 text-[15px] text-ink-2">Inviting people and changing roles is done by a Team Lead. You can see the team on the Team page.</p>
          <Link href="/team" className="mt-5 inline-flex h-11 items-center rounded-full bg-inverse px-5 text-[15px] font-medium text-inverse-ink">
            Go to Team
          </Link>
        </Card>
      </div>
    );
  }

  const rows = listAdminUsers();
  const active = rows.filter((r) => r.isActive);
  return (
    <ScrollMotion className="flex flex-col gap-6">
      <header data-reveal className="flex flex-col gap-1">
        <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">Users</h1>
        <p className="text-[15px] text-ink-2 sm:text-base">
          {active.length} active · {active.filter((r) => r.role === "TEAM_LEAD").length} Team{" "}
          {active.filter((r) => r.role === "TEAM_LEAD").length === 1 ? "Lead" : "Leads"} · {rows.length - active.length} deactivated. Invite people,
          set roles, and deactivate accounts.
        </p>
      </header>
      <AdminUsers rows={rows} meId={me.id} />
    </ScrollMotion>
  );
}
