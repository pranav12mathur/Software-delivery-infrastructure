"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  CircleDot,
  KeyRound,
  LayoutDashboard,
  Moon,
  Rocket,
  Search,
  Settings,
  Sun,
} from "lucide-react";
import { useTheme } from "@/components/providers/theme-provider";

interface SearchResultIssue {
  id: number;
  identifier: string;
  title: string;
  status: string;
}

interface SearchResultDeployment {
  id: string;
  branch: string;
  environment: string;
  status: string;
}

interface CommandItem {
  id: string;
  group: string;
  label: string;
  meta?: string;
  icon: React.ReactNode;
  action: () => void;
}

function CommandPaletteDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [issues, setIssues] = useState<SearchResultIssue[]>([]);
  const [deployments, setDeployments] = useState<SearchResultDeployment[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          setIssues(data.issues ?? []);
          setDeployments(data.deployments ?? []);
        }
      } catch {
        // Ignore aborted searches
      }
    }, 100);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const items = useMemo<CommandItem[]>(() => {
    const navItems: CommandItem[] = [
      {
        id: "nav-overview",
        group: "Navigation",
        label: "Workspace Overview",
        meta: "/workspace",
        icon: <LayoutDashboard className="h-3.5 w-3.5" />,
        action: () => router.push("/workspace"),
      },
      {
        id: "nav-issues",
        group: "Navigation",
        label: "Issues & Cycle Board",
        meta: "/issues",
        icon: <CircleDot className="h-3.5 w-3.5" />,
        action: () => router.push("/issues"),
      },
      {
        id: "nav-deployments",
        group: "Navigation",
        label: "Edge Deployments",
        meta: "/deployments",
        icon: <Rocket className="h-3.5 w-3.5" />,
        action: () => router.push("/deployments"),
      },
      {
        id: "nav-observability",
        group: "Navigation",
        label: "Request Logs & Latency",
        meta: "/observability",
        icon: <Activity className="h-3.5 w-3.5" />,
        action: () => router.push("/observability"),
      },
      {
        id: "nav-developers",
        group: "Navigation",
        label: "API Keys, Webhooks & Env",
        meta: "/developers",
        icon: <KeyRound className="h-3.5 w-3.5" />,
        action: () => router.push("/developers"),
      },
      {
        id: "nav-settings",
        group: "Navigation",
        label: "Workspace Settings",
        meta: "/settings",
        icon: <Settings className="h-3.5 w-3.5" />,
        action: () => router.push("/settings"),
      },
    ];

    const themeItems: CommandItem[] = [
      {
        id: "theme-toggle",
        group: "Appearance",
        label: `Switch to ${resolvedTheme === "dark" ? "Light" : "Dark"} Mode`,
        meta: "Theme",
        icon:
          resolvedTheme === "dark" ? (
            <Sun className="h-3.5 w-3.5" />
          ) : (
            <Moon className="h-3.5 w-3.5" />
          ),
        action: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
      },
    ];

    const q = query.trim().toLowerCase();
    const filteredNav = q
      ? navItems.filter(
          (i) => i.label.toLowerCase().includes(q) || (i.meta?.toLowerCase().includes(q) ?? false)
        )
      : navItems;
    const filteredTheme = q
      ? themeItems.filter((i) => i.label.toLowerCase().includes(q) || "theme dark light".includes(q))
      : themeItems;

    const issueItems: CommandItem[] = issues.map((iss) => ({
      id: `iss-${iss.id}`,
      group: "Issues",
      label: iss.title,
      meta: iss.identifier,
      icon: <CircleDot className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />,
      action: () => router.push(`/issues?open=${iss.identifier}`),
    }));

    const depItems: CommandItem[] = deployments.map((dep) => ({
      id: `dep-${dep.id}`,
      group: "Deployments",
      label: `${dep.branch} (${dep.environment})`,
      meta: dep.id,
      icon: <Rocket className="h-3.5 w-3.5" style={{ color: "var(--success-fg)" }} />,
      action: () => router.push(`/deployments?inspect=${dep.id}`),
    }));

    return [...issueItems, ...depItems, ...filteredNav, ...filteredTheme];
  }, [deployments, issues, query, resolvedTheme, router, setTheme]);

  const safeActiveIndex = items.length ? Math.min(activeIndex, items.length - 1) : 0;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
      } else if (e.key === "Enter" && items[safeActiveIndex]) {
        e.preventDefault();
        items[safeActiveIndex].action();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [items, onClose, safeActiveIndex]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 p-4 pt-20 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-full max-w-xl overflow-hidden rounded-xl border"
        style={{
          backgroundColor: "var(--bg-elevated)",
          borderColor: "var(--border-strong)",
          boxShadow: "var(--shadow-lg)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-2.5 border-b px-3.5 py-2.5"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: "var(--text-muted)" }} />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search issues, deployments, or jump to a page..."
            className="w-full bg-transparent text-[13px] outline-none placeholder:text-[var(--text-muted)]"
            style={{ color: "var(--text-primary)" }}
          />
          <kbd
            className="rounded border px-1.5 py-0.5 font-mono text-[10px]"
            style={{
              borderColor: "var(--border-subtle)",
              color: "var(--text-muted)",
              backgroundColor: "var(--bg-subtle)",
            }}
          >
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <div className="py-8 text-center text-[13px]" style={{ color: "var(--text-muted)" }}>
              No matching commands or records.
            </div>
          ) : (
            items.map((item, idx) => {
              const selected = idx === safeActiveIndex;
              const prevGroup = idx > 0 ? items[idx - 1].group : null;
              return (
                <React.Fragment key={item.id}>
                  {prevGroup !== item.group && (
                    <div
                      className="px-2.5 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wider"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      item.action();
                      onClose();
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors"
                    style={{
                      backgroundColor: selected ? "var(--bg-hover)" : "transparent",
                      color: "var(--text-primary)",
                    }}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span style={{ color: "var(--text-secondary)" }}>{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      {item.meta && (
                        <span
                          className="font-mono text-[11px]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {item.meta}
                        </span>
                      )}
                      {selected && (
                        <ArrowRight className="h-3 w-3" style={{ color: "var(--text-muted)" }} />
                      )}
                    </span>
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;
  return <CommandPaletteDialog onClose={onClose} />;
}
