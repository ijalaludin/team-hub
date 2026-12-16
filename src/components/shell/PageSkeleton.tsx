// Skeleton of the page being opened, shown by PageArea while a slow page change is pending
// (see NavigationOverlay.tsx). Its shape follows the destination path.

function Bone({ className = "" }: { className?: string }) {
  return <div className={`rounded-full bg-surface-3 animate-pulse motion-reduce:animate-none ${className}`} />;
}

function CardBone({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <div className={`rounded-[28px] bg-surface p-5 sm:p-6 ${className}`}>{children}</div>;
}

function Rows({ count, tall = false }: { count: number; tall?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`flex items-center gap-3 rounded-[20px] bg-surface-2 px-4 ${tall ? "py-4" : "py-3"}`}>
          <Bone className="h-5 w-12 rounded-md" />
          <Bone className={`h-4 ${["w-2/5", "w-1/2", "w-1/3", "w-3/5"][i % 4]}`} />
          <Bone className="ml-auto h-6 w-20" />
        </div>
      ))}
    </div>
  );
}

function Header({ action = false }: { action?: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-3">
        <Bone className="h-9 w-48 rounded-xl sm:h-11" />
        <Bone className="h-4 w-72 max-w-full" />
      </div>
      {action && <Bone className="h-11 w-36" />}
    </div>
  );
}

function ListSkeleton() {
  return (
    <>
      <Header action />
      <div className="flex flex-wrap gap-2">
        {["w-56", "w-32", "w-28", "w-32", "w-28"].map((w, i) => (
          <Bone key={i} className={`h-11 ${w}`} />
        ))}
      </div>
      <CardBone>
        <Rows count={6} />
      </CardBone>
    </>
  );
}

function DetailSkeleton() {
  return (
    <>
      <div className="flex flex-col gap-3">
        <Bone className="h-4 w-24" />
        <div className="flex gap-2">
          <Bone className="h-6 w-16 rounded-md" />
          <Bone className="h-6 w-24" />
          <Bone className="h-6 w-20" />
        </div>
        <Bone className="h-9 w-2/3 rounded-xl sm:h-11" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-6">
          <CardBone>
            <Bone className="h-5 w-32" />
            <div className="mt-4 flex flex-col gap-2.5">
              <Bone className="h-4 w-full" />
              <Bone className="h-4 w-11/12" />
              <Bone className="h-4 w-3/4" />
            </div>
          </CardBone>
          <CardBone>
            <Bone className="mb-4 h-5 w-24" />
            <Rows count={4} tall />
          </CardBone>
        </div>
        <div className="flex flex-col gap-6">
          {[3, 4].map((n, i) => (
            <CardBone key={i}>
              <Bone className="h-5 w-28" />
              <div className="mt-4 flex flex-col gap-3">
                {Array.from({ length: n }, (_, j) => (
                  <Bone key={j} className={`h-4 ${j % 2 ? "w-3/5" : "w-4/5"}`} />
                ))}
              </div>
            </CardBone>
          ))}
        </div>
      </div>
    </>
  );
}

function OverviewSkeleton() {
  return (
    <>
      <Header />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col gap-3 rounded-[24px] bg-surface p-4">
            <Bone className="h-4 w-20" />
            <Bone className="h-8 w-12 rounded-lg" />
            <Bone className="h-3 w-24" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <CardBone key={i}>
            <Bone className="mb-4 h-5 w-36" />
            <Rows count={3} tall />
          </CardBone>
        ))}
      </div>
    </>
  );
}

function shapeFor(path: string) {
  if (/^\/tasks\/(?!new$)[^/]+$/.test(path)) return <DetailSkeleton />;
  if (/^\/(tasks|plans|progress|settings\/tokens|admin\/users)$/.test(path) || /^\/projects\/[^/]+$/.test(path)) {
    return <ListSkeleton />;
  }
  return <OverviewSkeleton />;
}

export function PageSkeleton({ path }: { path: string }) {
  return (
    <div role="status" aria-label="Loading page" className="skeleton-in flex flex-col gap-6">
      <span className="sr-only">Loading page…</span>
      {shapeFor(path)}
    </div>
  );
}
