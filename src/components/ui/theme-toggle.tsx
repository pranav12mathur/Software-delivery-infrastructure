"use client";

import React from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { ThemeMode, useTheme } from "@/components/providers/theme-provider";

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { resolvedTheme, toggleTheme, mounted } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={
        mounted
          ? `Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`
          : "Toggle color theme"
      }
      title={
        mounted
          ? `Theme: ${resolvedTheme === "dark" ? "Dark" : "Light"} (click to switch)`
          : "Toggle theme"
      }
      className={`inline-flex items-center justify-center rounded-md border text-[13px] font-medium transition-colors duration-150 hover:bg-[var(--bg-hover)] ${
        compact ? "h-8 w-8" : "h-8 gap-1.5 px-2.5"
      }`}
      style={{
        borderColor: "var(--border-subtle)",
        backgroundColor: "var(--bg-elevated)",
        color: "var(--text-secondary)",
      }}
    >
      {!mounted ? (
        <span className="h-3.5 w-3.5" />
      ) : resolvedTheme === "dark" ? (
        <Sun className="h-3.5 w-3.5" />
      ) : (
        <Moon className="h-3.5 w-3.5" />
      )}
      {!compact && mounted && (
        <span className="text-[12px]" style={{ color: "var(--text-secondary)" }}>
          {resolvedTheme === "dark" ? "Light" : "Dark"}
        </span>
      )}
    </button>
  );
}

export function ThemeSegmentedControl() {
  const { theme, setTheme, mounted } = useTheme();
  const options: { value: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { value: "light", label: "Light", icon: <Sun className="h-3.5 w-3.5" /> },
    { value: "dark", label: "Dark", icon: <Moon className="h-3.5 w-3.5" /> },
    { value: "system", label: "System", icon: <Monitor className="h-3.5 w-3.5" /> },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="Color theme"
      className="inline-flex items-center rounded-lg border p-0.5"
      style={{
        borderColor: "var(--border-subtle)",
        backgroundColor: "var(--bg-subtle)",
      }}
    >
      {options.map((opt) => {
        const active = mounted && theme === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setTheme(opt.value)}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-medium transition-all duration-150"
            style={{
              backgroundColor: active ? "var(--bg-elevated)" : "transparent",
              color: active ? "var(--text-primary)" : "var(--text-muted)",
              boxShadow: active ? "var(--shadow-sm)" : "none",
            }}
          >
            {opt.icon}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
