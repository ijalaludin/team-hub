import Link from "next/link";
import { CircleCheckBig, Eye, Hammer, OctagonAlert, type LucideIcon } from "lucide-react";
import type { TaskStatus } from "@/lib/types";
import type { DashboardData } from "@/server/services/dashboard";

interface Tile {
  status: TaskStatus;
  label: string;
  icon: LucideIcon;
  note: (data: DashboardData) => string;
}

const TILES: Tile[] = [
  { status: "IN_PROGRESS", label: "In progress", icon: Hammer, note: (d) => `${d.urgentOpen} urgent open` },
  { status: "BLOCKED", label: "Blocked", icon: OctagonAlert, note: () => "Needs unblocking" },
  { status: "IN_REVIEW", label: "In review", icon: Eye, note: () => "Waiting on Team Lead" },
  { status: "DONE", label: "Done", icon: CircleCheckBig, note: (d) => `${d.statusCounts.BACKLOG} in backlog` },
];

export function StatusTiles({ data }: { data: DashboardData }) {
  return (
    <section data-reveal data-stagger aria-label="Tasks by status" className="grid grid-cols-2 gap-3 rounded-[28px] bg-surface p-3 sm:grid-cols-4">
      {TILES.map((tile, i) => {
        const featured = i === 0;
        const count = data.statusCounts[tile.status];
        const Icon = tile.icon;
        return (
          <Link
            key={tile.status}
            href={`/tasks?status=${tile.status}`}
            className={`flex min-h-[132px] flex-col justify-between rounded-[22px] p-4 transition-transform hover:-translate-y-0.5 ${
              featured ? "featured-forest text-white" : "bg-surface-2"
            }`}
          >
            <span className="flex items-start justify-between gap-2">
              <span className={`text-sm ${featured ? "text-white/85" : "text-ink-2"}`}>{tile.label}</span>
              <span className={`grid size-8 shrink-0 place-items-center rounded-full ${featured ? "bg-white/15" : "bg-surface-3"}`}>
                <Icon className="size-4" strokeWidth={1.75} />
              </span>
            </span>
            <span>
              <span data-count={count} className="block text-[30px] font-semibold leading-none tracking-tight tabular-nums">{count}</span>
              <span className={`mt-1.5 block text-xs ${featured ? "text-white/75" : "text-muted"}`}>{tile.note(data)}</span>
            </span>
          </Link>
        );
      })}
    </section>
  );
}
