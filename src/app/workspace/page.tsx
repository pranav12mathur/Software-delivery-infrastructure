"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CircleDot,
  GitBranch,
  Plus,
  Rocket,
  ShieldCheck,
} from "lucide-react";
import { AppShell } from "@/components/shell/app-shell";
import { Badge, ErrorState, LinkButton, SkeletonRow } from "@/components/ui/primitives";
import { formatDuration, formatRelativeTime } from "@/lib/format";
import type { Deployment, Issue } from "@/lib/types";

interface HealthData {
  workspace: { name: string; slug: string; primary_region: string };
  issues: { total: number; active: number; done: number };
  productionDeployment: Deployment | null;
  observability: { p95LatencyMs: number; errorRatePct: number; sampleCount: number };
}

export default function WorkspaceOverviewPage() {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOverviewData = useCallback(async () => {
    const [hRes, iRes, dRes] = await Promise.all([
      fetch("/api/health"),
      fetch("/api/issues?status=active"),
      fetch("/api/deployments"),
    ]);
    if (!hRes.ok || !iRes.ok || !dRes.ok) {
      throw new Error("Failed to load workspace telemetry.");
    }
    const [hJson, iJson, dJson] = await Promise.all([hRes.json(), iRes.json(), dRes.json()]);
    return {
      health: hJson as HealthData,
      issues: (iJson.issues ?? []).slice(0, 5) as Issue[],
      deployments: (dJson.deployments ?? []).slice(0, 4) as Deployment[],
    };
  }, []);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchOverviewData();
      setHealth(data.health);
      setIssues(data.issues);
      setDeployments(data.deployments);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unexpected error loading overview.");
    } finally {
      setLoading(false);
    }
  }, [fetchOverviewData]);

  useEffect(() => {
    let cancelled = false;
    fetchOverviewData()
      .then((data) => {
        if (cancelled) return;
        setHealth(data.health);
        setIssues(data.issues);
        setDeployments(data.deployments);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Unexpected error loading overview.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchOverviewData]);

  return (
    <AppShell
      title="Overview"
      description="Control plane summary across cycles, edge releases, and API telemetry"
      actions={
        <div className="flex items-center gap-2">
          <LinkButton href="/issues?new=1" size="sm" variant="secondary">
            <Plus className="h-3.5 w-3.5" />
            New Issue
          </LinkButton>
          <LinkButton href="/deployments?new=1" size="sm" variant="primary">
            <Rocket className="h-3.5 w-3.5" />
            Deploy
          </LinkButton>
        </div>
      }
    >
      <div className="space-y-6">
        {error && <ErrorState message={error} onRetry={loadOverview} />}

        {/* Hairline Metric Strip */}
        <section
          className="grid overflow-hidden rounded-lg border sm:grid-cols-2 lg:grid-cols-4"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--border-subtle)",
            gap: "1px",
          }}
        >
          {[
            {
              label: "Active Cycle Issues",
              value: loading ? "—" : String(health?.issues.active ?? 0),
              sub: loading ? "Loading" : `${health?.issues.done ?? 0} completed in Cycle 24`,
              icon: <CircleDot className="h-3.5 w-3.5" />,
            },
            {
              label: "Production Release",
              value: loading ? "—" : health?.productionDeployment?.id ?? "None",
              sub: loading
                ? "Checking edge"
                : health?.productionDeployment
                ? `${health.productionDeployment.branch} @ ${health.productionDeployment.commit_sha}`
                : "No active promotion",
              mono: true,
              icon: <Rocket className="h-3.5 w-3.5" />,
            },
            {
              label: "Edge p95 Latency",
              value: loading ? "—" : `${health?.observability.p95LatencyMs ?? 0} ms`,
              sub: loading
                ? "Sampling requests"
                : `Across ${health?.observability.sampleCount ?? 0} recent traces`,
              mono: true,
              icon: <Activity className="h-3.5 w-3.5" />,
            },
            {
              label: "5xx Error Rate",
              value: loading ? "—" : `${health?.observability.errorRatePct ?? 0}%`,
              sub: `Primary region: ${health?.workspace.primary_region ?? "iad1"}`,
              mono: true,
              icon: <ShieldCheck className="h-3.5 w-3.5" />,
            },
          ].map((metric) => (
            <div
              key={metric.label}
              className="flex flex-col justify-between p-4"
              style={{ backgroundColor: "var(--bg-elevated)" }}
            >
              <div className="flex items-center justify-between text-[12px]" style={{ color: "var(--text-muted)" }}>
                <span>{metric.label}</span>
                {metric.icon}
              </div>
              <div
                className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${
                  metric.mono ? "font-mono text-[20px]" : ""
                }`}
                style={{ color: "var(--text-primary)" }}
              >
                {metric.value}
              </div>
              <div className="mt-1 truncate text-[12px]" style={{ color: "var(--text-secondary)" }}>
                {metric.sub}
              </div>
            </div>
          ))}
        </section>

        {/* Two-column Workbench */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Active Issues */}
          <section
            className="overflow-hidden rounded-lg border lg:col-span-7"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div
              className="flex items-center justify-between border-b px-4 py-3"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="flex items-center gap-2">
                <h2 className="text-[13px] font-semibold">Active Cycle Issues</h2>
                <Badge tone="neutral">{issues.length}</Badge>
              </div>
              <Link
                href="/issues"
                className="inline-flex items-center gap-1 text-[12px] font-medium hover:underline"
                style={{ color: "var(--text-secondary)" }}
              >
                View all
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {loading ? (
              <div>
                <SkeletonRow columns={3} />
                <SkeletonRow columns={3} />
                <SkeletonRow columns={3} />
              </div>
            ) : issues.length === 0 ? (
              <div className="px-4 py-10 text-center text-[13px]" style={{ color: "var(--text-muted)" }}>
                No active issues in this cycle.
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {issues.map((issue) => (
                  <Link
                    key={issue.id}
                    href={`/issues?open=${issue.identifier}`}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-[var(--bg-hover)]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="shrink-0 font-mono text-[12px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {issue.identifier}
                      </span>
                      <span
                        className="truncate text-[13px] font-medium"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {issue.title}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge
                        tone={
                          issue.priority === "urgent"
                            ? "danger"
                            : issue.priority === "high"
                            ? "warning"
                            : "neutral"
                        }
                      >
                        {issue.priority}
                      </Badge>
                      <span className="hidden text-[12px] sm:inline" style={{ color: "var(--text-muted)" }}>
                        {issue.assignee.split(" ")[0]}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Recent Deployments */}
          <section
            className="overflow-hidden rounded-lg border lg:col-span-5"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div
              className="flex items-center justify-between border-b px-4 py-3"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <h2 className="text-[13px] font-semibold">Recent Deployments</h2>
              <Link
                href="/deployments"
                className="inline-flex items-center gap-1 text-[12px] font-medium hover:underline"
                style={{ color: "var(--text-secondary)" }}
              >
                All releases
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {loading ? (
              <div>
                <SkeletonRow columns={2} />
                <SkeletonRow columns={2} />
                <SkeletonRow columns={2} />
              </div>
            ) : (
              <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {deployments.map((dep) => (
                  <Link
                    key={dep.id}
                    href={`/deployments?inspect=${dep.id}`}
                    className="block px-4 py-3 transition-colors hover:bg-[var(--bg-hover)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[12px] font-medium">{dep.id}</span>
                        {dep.is_current_prod && <Badge tone="success">Production</Badge>}
                        {dep.status === "failed" && <Badge tone="danger">Failed</Badge>}
                        {dep.status === "building" && <Badge tone="info">Building</Badge>}
                      </div>
                      <span className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                        {formatDuration(dep.duration_ms)}
                      </span>
                    </div>
                    <p
                      className="mt-1 truncate text-[12px]"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {dep.commit_message}
                    </p>
                    <div
                      className="mt-1 flex items-center gap-2 font-mono text-[11px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <span className="inline-flex items-center gap-1">
                        <GitBranch className="h-3 w-3" />
                        {dep.branch}
                      </span>
                      <span>·</span>
                      <span>{formatRelativeTime(dep.created_at)}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
