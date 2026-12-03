"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  CheckCircle2,
  GitBranch,
  Globe,
  RefreshCw,
  Rocket,
  RotateCcw,
  Terminal,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/shell/app-shell";
import {
  Badge,
  Button,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  Select,
  SkeletonRow,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatDuration, formatRelativeTime } from "@/lib/format";
import type { Deployment, DeploymentEnvironment } from "@/lib/types";

function DeploymentsContent() {
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [envFilter, setEnvFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [inspected, setInspected] = useState<Deployment | null>(null);
  const [mutatingId, setMutatingId] = useState<string | null>(null);

  const [deployOpen, setDeployOpen] = useState(() => searchParams.get("new") === "1");
  const [branch, setBranch] = useState("main");
  const [env, setEnv] = useState<DeploymentEnvironment>("preview");
  const [region, setRegion] = useState("iad1");
  const [commitMsg, setCommitMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const inspectId = searchParams.get("inspect");

  const queryDeployments = useCallback(async () => {
    const params = new URLSearchParams();
    if (envFilter !== "all") params.set("environment", envFilter);
    if (statusFilter !== "all") params.set("status", statusFilter);
    const res = await fetch(`/api/deployments?${params.toString()}`);
    if (!res.ok) throw new Error("Failed to load deployments");
    const data = await res.json();
    return (data.deployments ?? []) as Deployment[];
  }, [envFilter, statusFilter]);

  const fetchDeployments = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const list = await queryDeployments();
        setDeployments(list);
        setInspected((prev) => (prev ? list.find((d) => d.id === prev.id) ?? prev : null));
      } catch (err) {
        if (!silent) setError(err instanceof Error ? err.message : "Failed to load deployments.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [queryDeployments]
  );

  useEffect(() => {
    let cancelled = false;
    queryDeployments()
      .then((list) => {
        if (cancelled) return;
        setDeployments(list);
        setError(null);
        if (inspectId) {
          const match = list.find((d) => d.id === inspectId);
          if (match) setInspected(match);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load deployments.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [inspectId, queryDeployments]);

  // Poll automatically while any deployment is actively building
  useEffect(() => {
    const hasBuilding = deployments.some((d) => d.status === "building");
    if (!hasBuilding) return;
    const timer = setInterval(() => {
      queryDeployments()
        .then((list) => {
          setDeployments(list);
          setInspected((prev) => (prev ? list.find((d) => d.id === prev.id) ?? prev : null));
        })
        .catch(() => {});
    }, 1200);
    return () => clearInterval(timer);
  }, [deployments, queryDeployments]);

  const currentProd = useMemo(
    () => deployments.find((d) => d.is_current_prod) ?? null,
    [deployments]
  );

  const handleTrigger = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/deployments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branch,
          environment: env,
          region,
          commit_message: commitMsg,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Trigger failed");

      setDeployments((prev) => [data.deployment, ...prev]);
      setInspected(data.deployment);
      setDeployOpen(false);
      setCommitMsg("");
      toast({
        title: `Build queued: ${data.deployment.id}`,
        description: `Compiling ${data.deployment.branch} in ${data.deployment.region}`,
        variant: "info",
      });
    } catch (err) {
      toast({
        title: "Deployment failed to start",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAction = async (id: string, action: "promote" | "rollback") => {
    setMutatingId(id);
    try {
      const res = await fetch(`/api/deployments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed");

      await fetchDeployments(true);
      toast({
        title: action === "rollback" ? `Rolled back to ${id}` : `Promoted ${id} to production`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Deployment update failed",
        description: err instanceof Error ? err.message : "Unable to update release",
        variant: "error",
      });
    } finally {
      setMutatingId(null);
    }
  };

  return (
    <AppShell
      title="Deployments"
      description="Atomic builds, preview branches, and instant production rollbacks"
      actions={
        <Button size="sm" variant="primary" onClick={() => setDeployOpen(true)}>
          <Rocket className="h-3.5 w-3.5" />
          Trigger Deployment
        </Button>
      }
    >
      <div className="space-y-5">
        {/* Current Production Highlight */}
        {currentProd && (
          <section
            className="flex flex-col justify-between gap-4 rounded-lg border p-4 sm:flex-row sm:items-center"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
              boxShadow: "var(--shadow-sm)",
            }}
          >
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="success">Active Production</Badge>
                <span className="font-mono text-[13px] font-semibold">{currentProd.id}</span>
                <span className="font-mono text-[12px]" style={{ color: "var(--text-muted)" }}>
                  acme-core.kestrel.app
                </span>
              </div>
              <p className="truncate text-[13px] font-medium" style={{ color: "var(--text-primary)" }}>
                {currentProd.commit_message}
              </p>
              <div
                className="flex flex-wrap items-center gap-3 font-mono text-[11px]"
                style={{ color: "var(--text-muted)" }}
              >
                <span className="inline-flex items-center gap-1">
                  <GitBranch className="h-3 w-3" />
                  {currentProd.branch} @ {currentProd.commit_sha}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Globe className="h-3 w-3" />
                  {currentProd.region}
                </span>
                <span>Built in {formatDuration(currentProd.duration_ms)}</span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => setInspected(currentProd)}>
                <Terminal className="h-3.5 w-3.5" />
                Inspect Build
              </Button>
            </div>
          </section>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {(["all", "production", "preview"] as const).map((e) => {
              const active = envFilter === e;
              return (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEnvFilter(e)}
                  className="h-7 rounded-md border px-2.5 text-[12px] font-medium capitalize transition-colors"
                  style={{
                    backgroundColor: active ? "var(--bg-active)" : "transparent",
                    borderColor: active ? "var(--border-strong)" : "transparent",
                    color: active ? "var(--text-primary)" : "var(--text-secondary)",
                  }}
                >
                  {e}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <Select
              aria-label="Filter deployment status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="ready">Ready</option>
              <option value="building">Building</option>
              <option value="failed">Failed</option>
            </Select>
            <Button size="sm" variant="ghost" onClick={() => fetchDeployments()}>
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {error && <ErrorState message={error} onRetry={() => fetchDeployments()} />}

        {/* Deployments Table */}
        {loading ? (
          <div
            className="overflow-hidden rounded-lg border"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <SkeletonRow columns={4} />
            <SkeletonRow columns={4} />
            <SkeletonRow columns={4} />
          </div>
        ) : deployments.length === 0 ? (
          <EmptyState
            icon={<Rocket className="h-4 w-4" />}
            title="No deployments found"
            description="Adjust environment or status filters, or trigger a new release build."
            action={
              <Button size="sm" variant="primary" onClick={() => setDeployOpen(true)}>
                Trigger Deployment
              </Button>
            }
          />
        ) : (
          <div
            className="overflow-hidden rounded-lg border"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
              {deployments.map((dep) => (
                <div
                  key={dep.id}
                  onClick={() => setInspected(dep)}
                  className="flex cursor-pointer flex-col justify-between gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-hover)] sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {dep.status === "ready" && (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--success-fg)" }} />
                      )}
                      {dep.status === "building" && (
                        <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" style={{ color: "var(--info-fg)" }} />
                      )}
                      {dep.status === "failed" && (
                        <XCircle className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--danger-fg)" }} />
                      )}
                      <span className="font-mono text-[13px] font-medium">{dep.id}</span>
                      <Badge tone={dep.environment === "production" ? "accent" : "neutral"}>
                        {dep.environment}
                      </Badge>
                      {dep.is_current_prod && <Badge tone="success">Current</Badge>}
                    </div>
                    <p className="truncate text-[13px]" style={{ color: "var(--text-primary)" }}>
                      {dep.commit_message}
                    </p>
                    <div
                      className="flex flex-wrap items-center gap-2.5 font-mono text-[11px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <span className="inline-flex items-center gap-1">
                        <GitBranch className="h-3 w-3" />
                        {dep.branch} ({dep.commit_sha})
                      </span>
                      <span>·</span>
                      <span>{dep.author}</span>
                      <span>·</span>
                      <span>{dep.region}</span>
                    </div>
                  </div>

                  <div
                    className="flex shrink-0 items-center gap-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="font-mono text-[12px] tabular-nums" style={{ color: "var(--text-muted)" }}>
                      {dep.status === "building" ? "Building..." : formatDuration(dep.duration_ms)}
                    </span>
                    <span className="hidden text-[12px] md:inline" style={{ color: "var(--text-muted)" }}>
                      {formatRelativeTime(dep.created_at)}
                    </span>
                    {dep.status === "ready" && !dep.is_current_prod && (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={mutatingId === dep.id}
                        onClick={() =>
                          handleAction(dep.id, dep.environment === "production" ? "rollback" : "promote")
                        }
                      >
                        {dep.environment === "production" ? (
                          <>
                            <RotateCcw className="h-3 w-3" />
                            Rollback
                          </>
                        ) : (
                          <>
                            <ArrowUpRight className="h-3 w-3" />
                            Promote
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Trigger Deployment Modal */}
      <Modal
        open={deployOpen}
        onClose={() => setDeployOpen(false)}
        title="Trigger New Deployment"
        description="Start an isolated build pipeline and run post-build edge verification."
      >
        <form onSubmit={handleTrigger} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
                Git Branch
              </label>
              <Input
                required
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="main"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
                Environment
              </label>
              <Select
                className="w-full"
                value={env}
                onChange={(e) => setEnv(e.target.value as DeploymentEnvironment)}
              >
                <option value="preview">Preview</option>
                <option value="production">Production</option>
              </Select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
              Primary Edge Region
            </label>
            <Select className="w-full" value={region} onChange={(e) => setRegion(e.target.value)}>
              <option value="iad1">iad1 — US East (N. Virginia)</option>
              <option value="fra1">fra1 — Europe (Frankfurt)</option>
              <option value="sfo1">sfo1 — US West (San Francisco)</option>
              <option value="hnd1">hnd1 — Asia Pacific (Tokyo)</option>
            </Select>
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
              Commit Message (optional)
            </label>
            <Input
              value={commitMsg}
              onChange={(e) => setCommitMsg(e.target.value)}
              placeholder="feat(edge): tighten cache-control stale-while-revalidate"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setDeployOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              Start Build
            </Button>
          </div>
        </form>
      </Modal>

      {/* Deployment Build Inspector Drawer */}
      <Drawer
        open={Boolean(inspected)}
        onClose={() => setInspected(null)}
        subtitle={
          inspected ? (
            <span className="font-mono">
              {inspected.id} · {inspected.branch} @ {inspected.commit_sha}
            </span>
          ) : null
        }
        title={inspected?.commit_message ?? "Deployment"}
      >
        {inspected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Status", value: inspected.status },
                { label: "Environment", value: inspected.environment },
                { label: "Region", value: inspected.region },
                {
                  label: "Duration",
                  value: inspected.status === "building" ? "Running" : formatDuration(inspected.duration_ms),
                },
              ].map((cell) => (
                <div
                  key={cell.label}
                  className="rounded-md border p-2.5"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    {cell.label}
                  </div>
                  <div className="mt-0.5 font-mono text-[12px] font-medium capitalize">
                    {cell.value}
                  </div>
                </div>
              ))}
            </div>

            {inspected.status === "ready" && !inspected.is_current_prod && (
              <div
                className="flex items-center justify-between rounded-lg border p-3"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <span className="text-[12px]" style={{ color: "var(--text-secondary)" }}>
                  {inspected.environment === "production"
                    ? "Restore this build as the active production alias."
                    : "Promote this preview artifact to production."}
                </span>
                <Button
                  size="sm"
                  variant="primary"
                  loading={mutatingId === inspected.id}
                  onClick={() =>
                    handleAction(
                      inspected.id,
                      inspected.environment === "production" ? "rollback" : "promote"
                    )
                  }
                >
                  {inspected.environment === "production" ? "Rollback Now" : "Promote to Production"}
                </Button>
              </div>
            )}

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                  Build Output
                </h3>
                {inspected.status === "building" && (
                  <span className="inline-flex items-center gap-1.5 text-[11px]" style={{ color: "var(--info-fg)" }}>
                    <RefreshCw className="h-3 w-3 animate-spin" />
                    Streaming logs...
                  </span>
                )}
              </div>
              <pre
                className="overflow-x-auto rounded-lg border p-3.5 font-mono text-[12px] leading-relaxed whitespace-pre-wrap"
                style={{
                  backgroundColor: "var(--bg-code)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                {inspected.build_logs}
              </pre>
            </div>
          </div>
        )}
      </Drawer>
    </AppShell>
  );
}

export default function DeploymentsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-[13px]">Loading deployments...</div>}>
      <DeploymentsContent />
    </Suspense>
  );
}
