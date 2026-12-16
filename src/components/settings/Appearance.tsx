"use client";

// Settings → Appearance: theme choice (stored in this browser) and what the system's motion setting does here.
import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { applyTheme, storedThemeChoice, THEME_EVENT, type ThemeChoice } from "@/components/shell/themeInit";

const OPTIONS: { value: ThemeChoice; label: string; hint: string; Icon: typeof Sun }[] = [
  { value: "light", label: "Light", hint: "Always light", Icon: Sun },
  { value: "dark", label: "Dark", hint: "Always dark", Icon: Moon },
  { value: "system", label: "Match system", hint: "Follows your device", Icon: Monitor },
];

export function ThemePicker() {
  const [choice, setChoice] = useState<ThemeChoice | null>(null);

  useEffect(() => {
    const sync = () => setChoice(storedThemeChoice());
    sync();
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);

  return (
    <fieldset>
      <legend className="text-sm font-medium">Theme</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        {OPTIONS.map(({ value, label, hint, Icon }) => {
          const selected = choice === value;
          return (
            <label
              key={value}
              className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 ${
                selected ? "border-ink bg-surface-2" : "border-line hover:bg-surface-2"
              }`}
            >
              <input
                type="radio"
                name="theme"
                value={value}
                checked={selected}
                onChange={() => applyTheme(value)}
                className="sr-only"
              />
              <span className={`grid size-9 shrink-0 place-items-center rounded-full ${selected ? "bg-inverse text-inverse-ink" : "bg-surface-3 text-ink-2"}`}>
                <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-[15px] font-medium">{label}</span>
                <span className="block text-xs text-muted">{hint}</span>
              </span>
            </label>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted">Saved in this browser only.</p>
    </fieldset>
  );
}

export function MotionStatus() {
  const [reduced, setReduced] = useState<boolean | null>(null);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  if (reduced === null) return null;
  return (
    <div className="rounded-2xl bg-surface-2 p-4 text-sm">
      <p className="font-medium">Motion: {reduced ? "reduced" : "full"}</p>
      <p className="mt-1 leading-relaxed text-ink-2">
        {reduced
          ? "Your device asks for less motion, so pages fade in without sliding and scrolling isn't smoothed. On Windows this follows Settings → Accessibility → Visual effects → Animation effects."
          : "Pages slide in as you scroll, and scrolling is smoothed. Turn on reduced motion in your device's accessibility settings to calm this down."}
      </p>
    </div>
  );
}
