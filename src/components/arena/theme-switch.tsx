"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/types";

type Theme = "dark" | "light";
const THEME_EVENT = "arena-theme-change";

function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.documentElement.style.colorScheme = theme;
}

export function ThemeSwitch({ locale }: { locale: Locale }) {
  const theme = useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener(THEME_EVENT, onStoreChange);
      window.addEventListener("storage", onStoreChange);
      return () => {
        window.removeEventListener(THEME_EVENT, onStoreChange);
        window.removeEventListener("storage", onStoreChange);
      };
    },
    () => document.documentElement.classList.contains("dark") ? "dark" : "light",
    () => "light",
  );

  function toggleTheme() {
    const nextTheme = theme === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
    window.localStorage.setItem("arena_theme", nextTheme);
    window.dispatchEvent(new Event(THEME_EVENT));
  }

  const label = theme === "dark"
    ? locale === "zh" ? "切换到浅色模式" : "Switch to light mode"
    : locale === "zh" ? "切换到深色模式" : "Switch to dark mode";

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className="theme-switch"
      aria-label={label}
      title={label}
      onClick={toggleTheme}
    >
      {theme === "dark" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </Button>
  );
}
