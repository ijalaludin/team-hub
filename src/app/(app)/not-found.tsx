import Link from "next/link";
import { Card } from "@/components/ui/Card";

export default function NotFound() {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">Not found</h1>
        <p className="mt-1 text-[15px] text-ink-2">There's no page, project or task at this address.</p>
      </header>
      <Card className="max-w-xl">
        <p className="text-[15px] text-ink-2">Check the link, or find it from the task list.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/tasks" className="inline-flex h-11 items-center rounded-full bg-inverse px-5 text-[15px] font-medium text-inverse-ink">
            All tasks
          </Link>
          <Link href="/" className="inline-flex h-11 items-center rounded-full bg-surface-2 px-5 text-[15px] font-medium hover:bg-surface-3">
            Overview
          </Link>
        </div>
      </Card>
    </div>
  );
}
