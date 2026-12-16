"use client";

// Page transition: Next.js remounts a template on every navigation, so this entry animation plays each time
// the page changes. The first page of a visit is skipped (the shell intro and the page's own reveals already
// play then). The page's ScrollMotion reveals run inside this, so cards still stagger in as the page arrives.
// Reduced motion: a short fade, no movement.

import { useRef } from "react";
import { usePathname } from "next/navigation";
import { gsap, prefersReducedMotion, useGSAP } from "@/lib/gsap";

// Module state survives remounts. Tracking the first path (not a "mounted once" flag) keeps React's
// development double-mount from counting as a navigation.
let initialPath: string | null = null;
let navigated = false;

export default function PageTransition({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useGSAP(
    () => {
      if (initialPath === null) initialPath = pathname;
      if (pathname !== initialPath) navigated = true;
      if (!navigated || !ref.current) return;

      const reduced = prefersReducedMotion();
      gsap.fromTo(
        ref.current,
        // Short: the page's own reveals play inside this, and the content is usually already here.
        { autoAlpha: 0, y: reduced ? 0 : 6 },
        { autoAlpha: 1, y: 0, duration: reduced ? 0.15 : 0.22, ease: "power2.out", clearProps: "all" },
      );
    },
    { scope: ref },
  );

  return <div ref={ref}>{children}</div>;
}
