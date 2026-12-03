"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Check,
  CircleDot,
  Copy,
  GitBranch,
  KeyRound,
  Rocket,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { KestrelLogo } from "@/components/ui/kestrel-logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Badge, LinkButton } from "@/components/ui/primitives";

interface HealthSummary {
  status: string;
  workspace: { name: string; slug: string; primary_region: string };
  issues: { total: number; active: number; done: number };
  productionDeployment: {
    id: string;
    branch: string;
    commit_sha: string;
    commit_message: string;
    region: string;
    duration_ms: number;
  } | null;
  observability: { p95LatencyMs: number; errorRatePct: number };
}

const CODE_SNIPPETS: Record<"TypeScript" | "cURL" | "Go", string> = {
  TypeScript: `import { Kestrel } from "@kestrel/sdk";

const kestrel = new Kestrel({
  apiKey: process.env.KESTREL_API_KEY,
  region: "iad1",
});

const release = await kestrel.deployments.create({
  branch: "main",
  environment: "production",
  verifyChecks: true,
});

console.log(release.id, release.status); // dpl_9f4a21 ready`,
  cURL: `curl -X POST https://api.kestrel.dev/v1/deployments \\
  -H "Authorization: Bearer kest_live_91a8••••4f91" \\
  -H "Content-Type: application/json" \\
  -d '{
    "branch": "main",
    "environment": "production",
    "region": "iad1"
  }'`,
  Go: `package main

import "github.com/kestrel-dev/kestrel-go"

func main() {
  client := kestrel.NewClient(os.Getenv("KESTREL_API_KEY"))
  dep, err := client.Deployments.Create(ctx, kestrel.DeployParams{
    Branch:      "main",
    Environment: "production",
    Region:      "iad1",
  })
  _ = dep, err
}`,
};

export default function LandingPage() {
  const [health, setHealth] = useState<HealthSummary | null>(null);
  const [previewTab, setPreviewTab] = useState<"releases" | "cycles" | "logs">("releases");
  const [lang, setLang] = useState<"TypeScript" | "cURL" | "Go">("TypeScript");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setHealth(data);
      })
      .catch(() => {});
  }, []);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(CODE_SNIPPETS[lang]);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--bg-canvas)" }}>
      {/* Top Navbar */}
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-md"
        style={{
          backgroundColor: "color-mix(in srgb, var(--bg-canvas) 86%, transparent)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-7">
            <Link
              href="/"
              className="flex items-center gap-2 text-[14px] font-semibold tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              <KestrelLogo size={20} />
              <span>Kestrel</span>
            </Link>
            <nav className="hidden items-center gap-5 text-[13px] md:flex">
              <Link
                href="/issues"
                className="transition-colors hover:text-[var(--text-primary)]"
                style={{ color: "var(--text-secondary)" }}
              >
                Issues
              </Link>
              <Link
                href="/deployments"
                className="transition-colors hover:text-[var(--text-primary)]"
                style={{ color: "var(--text-secondary)" }}
              >
                Deployments
              </Link>
              <Link
                href="/observability"
                className="transition-colors hover:text-[var(--text-primary)]"
                style={{ color: "var(--text-secondary)" }}
              >
                Observability
              </Link>
              <Link
                href="/developers"
                className="transition-colors hover:text-[var(--text-primary)]"
                style={{ color: "var(--text-secondary)" }}
              >
                Developers
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <LinkButton href="/workspace" variant="primary">
              Open Workspace
              <ArrowRight className="h-3.5 w-3.5" />
            </LinkButton>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="hairline-grid border-b" style={{ borderColor: "var(--border-subtle)" }}>
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-14 sm:px-6 sm:pt-20">
          <div className="max-w-3xl">
            <div
              className="mb-5 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[12px]"
              style={{
                backgroundColor: "var(--bg-elevated)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-secondary)",
                boxShadow: "var(--shadow-sm)",
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: "var(--success-fg)" }}
              />
              {health ? (
                <span className="font-mono text-[11px] tabular-nums">
                  {health.workspace.slug} · {health.workspace.primary_region} · p95{" "}
                  {health.observability.p95LatencyMs}ms · {health.issues.active} active issues
                </span>
              ) : (
                <span className="font-mono text-[11px]">Control plane operational · iad1</span>
              )}
            </div>

            <h1
              className="text-3xl font-semibold tracking-[-0.03em] sm:text-5xl sm:leading-[1.08]"
              style={{ color: "var(--text-primary)" }}
            >
              Software delivery infrastructure built for engineering speed.
            </h1>

            <p
              className="mt-4 max-w-2xl text-[15px] leading-relaxed sm:text-[17px]"
              style={{ color: "var(--text-secondary)" }}
            >
              Kestrel brings issue cycles, atomic edge deployments, request trace telemetry, and
              scoped developer credentials into one fast, keyboard-first workspace.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <LinkButton href="/workspace" variant="primary" className="h-9 px-4 text-[13px]">
                Launch Workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </LinkButton>
              <LinkButton href="/developers" variant="secondary" className="h-9 px-4 text-[13px]">
                <Terminal className="h-3.5 w-3.5" />
                Explore API & Webhooks
              </LinkButton>
            </div>
          </div>

          {/* Interactive Live Workspace Preview */}
          <div
            className="mt-12 overflow-hidden rounded-xl border"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-strong)",
              boxShadow: "var(--shadow-lg)",
            }}
          >
            <div
              className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-2.5"
              style={{
                backgroundColor: "var(--bg-subtle)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="flex items-center gap-2">
                <span className="font-mono text-[12px] font-medium" style={{ color: "var(--text-primary)" }}>
                  acme-core
                </span>
                <span style={{ color: "var(--border-strong)" }}>/</span>
                <span className="text-[12px]" style={{ color: "var(--text-muted)" }}>
                  Live Control Plane
                </span>
              </div>

              <div
                className="inline-flex rounded-md border p-0.5"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-canvas)",
                }}
              >
                {(
                  [
                    { id: "releases", label: "Deployments" },
                    { id: "cycles", label: "Cycle 24" },
                    { id: "logs", label: "Edge Traces" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPreviewTab(tab.id)}
                    className="rounded px-2.5 py-1 text-[12px] font-medium transition-colors"
                    style={{
                      backgroundColor: previewTab === tab.id ? "var(--bg-hover)" : "transparent",
                      color: previewTab === tab.id ? "var(--text-primary)" : "var(--text-muted)",
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
              {previewTab === "releases" && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <Badge tone="success">Current Production</Badge>
                      <span className="font-mono text-[13px] font-medium">
                        {health?.productionDeployment?.id ?? "dpl_9f4a21"}
                      </span>
                      <span className="text-[13px]" style={{ color: "var(--text-secondary)" }}>
                        {health?.productionDeployment?.commit_message ??
                          "perf(edge): lazy-load OTel exporter when sampling disabled"}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[12px]" style={{ color: "var(--text-muted)" }}>
                      <span className="inline-flex items-center gap-1">
                        <GitBranch className="h-3.5 w-3.5" />
                        {health?.productionDeployment?.branch ?? "main"}
                      </span>
                      <span>{health?.productionDeployment?.commit_sha ?? "a84f91c"}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <Badge tone="info">Preview</Badge>
                      <span className="font-mono text-[13px] font-medium">dpl_8c2b10</span>
                      <span className="text-[13px]" style={{ color: "var(--text-secondary)" }}>
                        feat(webhooks): enforce 24h idempotency-key replay window
                      </span>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[12px]" style={{ color: "var(--text-muted)" }}>
                      <span>feat/idempotent-webhooks</span>
                      <span>31.2s</span>
                    </div>
                  </div>
                </>
              )}

              {previewTab === "cycles" && (
                <>
                  <div className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[12px]" style={{ color: "var(--text-muted)" }}>
                        KES-101
                      </span>
                      <span className="text-[13px] font-medium">
                        Enforce idempotency-key window across webhook retry queue
                      </span>
                    </div>
                    <Badge tone="danger">Urgent</Badge>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[12px]" style={{ color: "var(--text-muted)" }}>
                        KES-102
                      </span>
                      <span className="text-[13px] font-medium">
                        Zero-downtime edge routing failover for iad1 → fra1
                      </span>
                    </div>
                    <Badge tone="accent">In Review</Badge>
                  </div>
                </>
              )}

              {previewTab === "logs" && (
                <>
                  <div className="flex items-center justify-between gap-4 px-5 py-3.5 font-mono text-[12px]">
                    <div className="flex items-center gap-3">
                      <Badge tone="success">200</Badge>
                      <span>GET /v1/deployments?env=production</span>
                    </div>
                    <span style={{ color: "var(--text-muted)" }}>iad1 · 18ms</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 px-5 py-3.5 font-mono text-[12px]">
                    <div className="flex items-center gap-3">
                      <Badge tone="success">201</Badge>
                      <span>POST /v1/deployments</span>
                    </div>
                    <span style={{ color: "var(--text-muted)" }}>iad1 · 86ms</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Architecture Capabilities */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-10 max-w-xl">
          <p className="font-mono text-[12px] uppercase tracking-wider" style={{ color: "var(--accent)" }}>
            Platform Architecture
          </p>
          <h2
            className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl"
            style={{ color: "var(--text-primary)" }}
          >
            Built for teams that measure latency in milliseconds.
          </h2>
        </div>

        <div
          className="grid overflow-hidden rounded-xl border md:grid-cols-2"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--border-subtle)",
            gap: "1px",
          }}
        >
          {[
            {
              icon: <CircleDot className="h-4 w-4" />,
              title: "Cycle-driven issue workflows",
              desc: "Keyboard-first issue tracking with instant status transitions, priority triage, inline descriptions, and threaded review notes.",
              href: "/issues",
              cta: "Open Issues",
            },
            {
              icon: <Rocket className="h-4 w-4" />,
              title: "Atomic edge deployments & rollbacks",
              desc: "Inspect real-time build streams, promote preview branches to production, or roll back globally in a single click.",
              href: "/deployments",
              cta: "View Deployments",
            },
            {
              icon: <Activity className="h-4 w-4" />,
              title: "Structured request observability",
              desc: "Inspect p50/p95 tail latency, filter status classes, and examine full request/response JSON traces by region.",
              href: "/observability",
              cta: "Inspect Logs",
            },
            {
              icon: <KeyRound className="h-4 w-4" />,
              title: "Scoped API keys, webhooks & secrets",
              desc: "Issue prefixed bearer tokens, test webhook event deliveries, and manage environment-scoped runtime secrets.",
              href: "/developers",
              cta: "Developer Settings",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="flex flex-col justify-between p-6"
              style={{ backgroundColor: "var(--bg-canvas)" }}
            >
              <div>
                <div
                  className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-md border"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  {item.icon}
                </div>
                <h3 className="text-[15px] font-semibold tracking-tight">{item.title}</h3>
                <p
                  className="mt-1.5 text-[13px] leading-relaxed"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {item.desc}
                </p>
              </div>
              <div className="mt-5">
                <Link
                  href={item.href}
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium transition-colors hover:underline"
                  style={{ color: "var(--text-primary)" }}
                >
                  {item.cta}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Developer SDK Section */}
      <section className="border-t" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-subtle)" }}>
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <div className="inline-flex items-center gap-1.5 text-[12px] font-medium" style={{ color: "var(--accent)" }}>
              <ShieldCheck className="h-4 w-4" />
              Developer-First Primitives
            </div>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">
              Automate releases straight from CI.
            </h2>
            <p className="mt-2.5 text-[13px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              Every action in the Kestrel dashboard maps 1:1 to a predictable REST endpoint with
              idempotency keys, signed webhook payloads, and strict regional routing.
            </p>
            <div className="mt-5 flex items-center gap-3">
              <LinkButton href="/developers" variant="secondary">
                Manage API Keys
              </LinkButton>
              <LinkButton href="/observability" variant="ghost">
                Live Trace Viewer
              </LinkButton>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div
              className="overflow-hidden rounded-xl border"
              style={{
                backgroundColor: "var(--bg-elevated)",
                borderColor: "var(--border-strong)",
                boxShadow: "var(--shadow-md)",
              }}
            >
              <div
                className="flex items-center justify-between border-b px-3.5 py-2"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div className="flex items-center gap-1">
                  {(["TypeScript", "cURL", "Go"] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setLang(tab)}
                      className="rounded px-2.5 py-1 font-mono text-[12px] transition-colors"
                      style={{
                        backgroundColor: lang === tab ? "var(--bg-elevated)" : "transparent",
                        color: lang === tab ? "var(--text-primary)" : "var(--text-muted)",
                        boxShadow: lang === tab ? "var(--shadow-sm)" : "none",
                      }}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-[12px] transition-colors hover:bg-[var(--bg-hover)]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <pre
                className="overflow-x-auto p-4 font-mono text-[12px] leading-relaxed"
                style={{
                  backgroundColor: "var(--bg-code)",
                  color: "var(--text-primary)",
                }}
              >
                <code>{CODE_SNIPPETS[lang]}</code>
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t" style={{ borderColor: "var(--border-subtle)" }}>
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-[12px] sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2" style={{ color: "var(--text-secondary)" }}>
            <KestrelLogo size={16} />
            <span className="font-medium" style={{ color: "var(--text-primary)" }}>
              Kestrel
            </span>
            <span>·</span>
            <span>Engineering Control Plane</span>
          </div>
          <div className="flex flex-wrap items-center gap-5" style={{ color: "var(--text-muted)" }}>
            <Link href="/workspace" className="hover:text-[var(--text-primary)]">
              Workspace
            </Link>
            <Link href="/issues" className="hover:text-[var(--text-primary)]">
              Issues
            </Link>
            <Link href="/deployments" className="hover:text-[var(--text-primary)]">
              Deployments
            </Link>
            <Link href="/observability" className="hover:text-[var(--text-primary)]">
              Observability
            </Link>
            <Link href="/settings" className="hover:text-[var(--text-primary)]">
              Settings
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
