"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ChevronRight,
  CircleDot,
  KeyRound,
  LayoutDashboard,
  Menu,
  Rocket,
  Search,
  Settings,
  X,
} from "lucide-react";
import { KestrelLogo } from "@/components/ui/kestrel-logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { CommandPalette } from "@/components/shell/command-palette";

const NAV_ITEMS = [
  { href: "/workspace", label: "Overview", icon: LayoutDashboard },
  { href: "/issues", label: "Issues", icon: CircleDot },
  { href: "/deployments", label: "Deployments", icon: Rocket },
  { href: "/observability", label: "Observability", icon: Activity },
  { href: "/developers", label: "Developers", icon: KeyRound },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [workspaceName, setWorkspaceName] = useState("Acme Core Infra");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.settings?.name) {
          setWorkspaceName(data.settings.name);
        }
      })
      .catch(() => {});
  }, [pathname]);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-3">
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1.5 py-1">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-md py-0.5 text-[13px] font-semibold tracking-tight transition-opacity hover:opacity-80"
            style={{ color: "var(--text-primary)" }}
          >
            <KestrelLogo size={18} />
            <span className="truncate">{workspaceName}</span>
          </Link>
          <span
            className="rounded border px-1.5 py-0.5 font-mono text-[10px]"
            style={{
              borderColor: "var(--border-subtle)",
              color: "var(--text-muted)",
              backgroundColor: "var(--bg-elevated)",
            }}
          >
            PRO
          </span>
        </div>

        <button
          type="button"
          onClick={() => setCmdOpen(true)}
          className="flex h-8 w-full items-center justify-between rounded-md border px-2.5 text-[12px] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)]"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-elevated)",
            color: "var(--text-muted)",
          }}
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5" />
            <span>Search or jump...</span>
          </span>
          <kbd
            className="rounded border px-1 py-0.5 font-mono text-[10px] leading-none"
            style={{
              borderColor: "var(--border-subtle)",
              backgroundColor: "var(--bg-subtle)",
            }}
          >
            Ctrl K
          </kbd>
        </button>

        <nav aria-label="Workspace navigation" className="space-y-0.5 pt-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors"
                style={{
                  backgroundColor: active ? "var(--bg-active)" : "transparent",
                  color: active ? "var(--text-primary)" : "var(--text-secondary)",
                }}
              >
                <Icon
                  className="h-4 w-4 shrink-0"
                  style={{ color: active ? "var(--text-primary)" : "var(--text-muted)" }}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t pt-3" style={{ borderColor: "var(--border-subtle)" }}>
        <div
          className="flex items-center justify-between rounded-md px-2 py-1.5 text-[12px]"
          style={{ color: "var(--text-secondary)" }}
        >
          <span className="flex items-center gap-2">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: "var(--success-fg)" }}
            />
            Edge nominal
          </span>
          <span className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
            iad1
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 px-1">
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-[12px] transition-colors hover:text-[var(--text-primary)]"
            style={{ color: "var(--text-muted)" }}
          >
            Product Site
            <ChevronRight className="h-3 w-3" />
          </Link>
          <ThemeToggle compact />
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen" style={{ backgroundColor: "var(--bg-canvas)" }}>
      {/* Desktop Sidebar */}
      <aside
        className="sticky top-0 hidden h-screen w-60 shrink-0 border-r lg:block"
        style={{
          backgroundColor: "var(--bg-subtle)",
          borderColor: "var(--border-subtle)",
        }}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-black/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="h-full w-64 border-r"
            style={{
              backgroundColor: "var(--bg-subtle)",
              borderColor: "var(--border-subtle)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end p-2 pb-0">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-md p-1.5 hover:bg-[var(--bg-hover)]"
                style={{ color: "var(--text-muted)" }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="sticky top-0 z-30 flex h-12 items-center justify-between gap-4 border-b px-4 sm:px-6"
          style={{
            backgroundColor: "var(--bg-canvas)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-1.5 hover:bg-[var(--bg-hover)] lg:hidden"
              style={{ color: "var(--text-secondary)" }}
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-baseline gap-2.5">
              <h1
                className="truncate text-[14px] font-semibold tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                {title}
              </h1>
              {description && (
                <span
                  className="hidden truncate text-[12px] md:inline"
                  style={{ color: "var(--text-muted)" }}
                >
                  {description}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {actions}
            <div className="lg:hidden">
              <ThemeToggle compact />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">{children}</main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
