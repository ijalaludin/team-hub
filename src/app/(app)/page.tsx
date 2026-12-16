import { ActivityTable } from "@/components/dashboard/ActivityTable";
import { AttentionCard } from "@/components/dashboard/AttentionCard";
import { PlansCard } from "@/components/dashboard/PlansCard";
import { StatusTiles } from "@/components/dashboard/StatusTiles";
import { ChestOpener } from "@/components/collection/ChestOpener";
import { WorkloadChart } from "@/components/dashboard/WorkloadChart";
import { ScrollMotion } from "@/components/motion/ScrollMotion";
import { getSessionUser } from "@/server/auth/session";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { getDashboard } from "@/server/services/dashboard";
import { COLLECTION_ENABLED } from "@/lib/features";
import { getCollection } from "@/server/services/rewards";

export const dynamic = "force-dynamic";

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const timeFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "UTC" });

function greeting(date = new Date()) {
  const h = date.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default async function DashboardPage() {
  const user = await getSessionUser();
  const data = getDashboard();
  const collection = COLLECTION_ENABLED ? getCollection(user.id) : null;

  return (
    <ScrollMotion className="flex flex-col gap-6">
      <header data-reveal>
        <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">
          {greeting()}, {user.name.split(" ")[0]}
        </h1>
        <p className="mt-1 text-[15px] text-ink-2 sm:text-base">
          Track every task, keep plans approved, and see who is blocked.
        </p>
      </header>

      {/* Row 1: chests | status strip + plans. Row 2: recent progress | attention + workload. */}
      <div className="grid gap-6 xl:grid-cols-12">
        {collection && <div className="min-w-0 xl:col-span-5">
          <Card className="h-full">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">Chests</h2>
                <p className="mt-0.5 text-sm text-ink-2">Every task you finish earns one</p>
              </div>
              <Link href="/collection" className="flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1.5 text-sm font-medium text-ink-2 hover:text-ink">
                <span className="tabular-nums">
                  {collection.collected}/{collection.total}
                </span>{" "}
                stickers
                <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
            <div className="mt-4">
              <ChestOpener chests={collection.unopened} variant="feature" />
            </div>
          </Card>
        </div>}
        <div className={`flex min-w-0 flex-col gap-6 ${collection ? "xl:col-span-7" : "xl:col-span-12"}`}>
          <StatusTiles data={data} />
          <PlansCard data={data} />
        </div>

        <div className="min-w-0 xl:col-span-8">
          <ActivityTable
            rows={data.activity.map((a) => ({
              id: a.id,
              code: a.code,
              title: a.title,
              summary: a.summary,
              author: a.author,
              status: a.status,
              source: a.source,
              date: dateFormat.format(new Date(a.createdAt)),
              time: `${timeFormat.format(new Date(a.createdAt))} UTC`,
            }))}
          />
        </div>
        <div className="grid min-w-0 grid-cols-1 content-start gap-6 md:grid-cols-2 xl:col-span-4 xl:grid-cols-1">
          <AttentionCard data={data} />
          <WorkloadChart data={data} />
        </div>
      </div>
    </ScrollMotion>
  );
}
