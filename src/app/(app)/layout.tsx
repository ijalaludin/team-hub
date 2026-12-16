import { Suspense } from "react";
import { NavigationOverlay } from "@/components/shell/NavigationOverlay";
import { PageArea } from "@/components/shell/PageArea";
import { TopBar } from "@/components/shell/TopBar";
import { SideRail } from "@/components/shell/SideRail";
import { ScrollMotion } from "@/components/motion/ScrollMotion";
import { getSessionUser } from "@/server/auth/session";
import { getDashboard } from "@/server/services/dashboard";
import { COLLECTION_ENABLED } from "@/lib/features";
import { unopenedCount } from "@/server/services/rewards";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  const attentionCount = getDashboard().attention.length;
  const chestCount = COLLECTION_ENABLED ? unopenedCount(user.id) : 0;

  return (
    <div className="min-h-dvh p-0 sm:p-4 xl:p-8">
      {/* useSearchParams needs a Suspense boundary */}
      <Suspense fallback={null}>
        <NavigationOverlay />
      </Suspense>
      <ScrollMotion className="mx-auto max-w-[1440px] bg-canvas px-4 py-4 sm:rounded-[36px] sm:px-6 sm:py-6">
        <TopBar
          user={{ name: user.name, email: user.email, roleLabel: user.role === "TEAM_LEAD" ? "Team Lead" : "Developer", isLead: user.role === "TEAM_LEAD" }}
          attentionCount={attentionCount}
          chestCount={chestCount}
        />
        <div className="mt-6 grid gap-6 lg:grid-cols-[52px_minmax(0,1fr)]">
          <SideRail chestCount={chestCount} />
          <main className="min-w-0">
            <PageArea>{children}</PageArea>
          </main>
        </div>
      </ScrollMotion>
    </div>
  );
}
