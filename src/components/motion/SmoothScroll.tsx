"use client";

// Lenis smooth scrolling for the window, driven by GSAP's ticker so ScrollTrigger reads the same scroll position
// on the same frame (no lag between smoothed scroll and scroll-triggered animations).
// Off under prefers-reduced-motion (eased, inertial scrolling is a common motion-sickness trigger); it switches
// on or off live when that setting changes. Nested scroll areas keep native scrolling: horizontal ones by default,
// any other with the data-lenis-prevent attribute.

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { gsap, ScrollTrigger } from "@/lib/gsap";

export function SmoothScroll() {
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let lenis: Lenis | null = null;
    const tick = (time: number) => lenis?.raf(time * 1000);

    const start = () => {
      if (lenis || reduced.matches) return;
      lenis = new Lenis({ autoRaf: false, lerp: 0.1, anchors: true });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0); // Lenis needs real elapsed time, not GSAP's lag-smoothed time
    };
    const stop = () => {
      if (!lenis) return;
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33); // GSAP's default
      lenis.destroy();
      lenis = null;
    };
    const onChange = () => (reduced.matches ? stop() : start());

    start();
    reduced.addEventListener("change", onChange);
    return () => {
      reduced.removeEventListener("change", onChange);
      stop();
    };
  }, []);

  return null;
}
