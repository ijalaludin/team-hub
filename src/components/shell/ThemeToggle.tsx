"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { applyTheme, storedThemeChoice, systemTheme, THEME_EVENT } from "./themeInit";

type Theme = "light" | "dark";

export function ThemeToggle({ orientation = "vertical" }: { orientation?: "vertical" | "horizontal" }) {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    const sync = () => setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    sync();
    window.addEventListener(THEME_EVENT, sync);
    // With no saved choice ("Match system" in Settings), follow the OS when it switches.
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystem = () => {
      if (storedThemeChoice() !== "system") return;
      document.documentElement.dataset.theme = systemTheme();
      sync();
    };
    media.addEventListener("change", onSystem);
    return () => {
      window.removeEventListener(THEME_EVENT, sync);
      media.removeEventListener("change", onSystem);
    };
  }, []);

  const options: { value: Theme; label: string; Icon: typeof Sun }[] = [
    { value: "light", label: "Light theme", Icon: Sun },
    { value: "dark", label: "Dark theme", Icon: Moon },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="Colour theme"
      className={`flex gap-1 rounded-full bg-surface p-1.5 ${orientation === "vertical" ? "flex-col" : "flex-row"}`}
    >
      {options.map(({ value, label, Icon }) => {
        const selected = theme === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={label}
            title={label}
            onClick={() => applyTheme(value)}
            className={`grid size-9 place-items-center rounded-full transition-colors ${
              selected ? "bg-surface-3 text-ink" : "text-muted hover:bg-surface-2 hover:text-ink"
            }`}
          >
            <Icon className="size-[18px]" strokeWidth={1.75} />
          </button>
        );
      })}
    </div>
  );
}
