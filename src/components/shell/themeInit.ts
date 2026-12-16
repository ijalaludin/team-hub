// Shared by the root layout (server) and ThemeToggle (client). Keep this module free of "use client":
// a server component importing a value from a client module gets a client reference, not the value.

export const THEME_STORAGE_KEY = "teamhub-theme";

// Runs in <head> before paint: applies the stored or system theme without a flash, and adds html.js so
// CSS can hide elements that JavaScript will animate in (see ScrollMotion).
export const headInitScript = `(function(){var d=document.documentElement;d.classList.add("js");try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}d.dataset.theme=t}catch(e){d.dataset.theme="light"}})();`;

// Client helpers shared by ThemeToggle (shell) and ThemePicker (Settings). Call only in the browser.
export type ThemeChoice = "light" | "dark" | "system";
/** Fired on window after the theme changes, so every theme control can resync. */
export const THEME_EVENT = "teamhub-theme-change";

export function storedThemeChoice(): ThemeChoice {
  try {
    const t = localStorage.getItem(THEME_STORAGE_KEY);
    return t === "light" || t === "dark" ? t : "system";
  } catch {
    return "system";
  }
}

export function systemTheme(): "light" | "dark" {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(choice: ThemeChoice) {
  document.documentElement.dataset.theme = choice === "system" ? systemTheme() : choice;
  try {
    if (choice === "system") localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // storage unavailable (private mode); the choice lasts for this page view only
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}
