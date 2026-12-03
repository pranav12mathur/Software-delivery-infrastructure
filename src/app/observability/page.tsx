"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, Check, Copy, Play, Search } from "lucide-react";
import { AppShell } from "@/components/shell/app-shell";
import {
  Badge,
  Button,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  Select,
  SkeletonRow,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatTimeClock } from "@/lib/format";
import type { RequestLog } from "@/lib/types";

interface MetricsPayload {
  total: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  errorCount: number;
  series: Array<{ idx: number; latency_ms: number; status_code: number; created_at: string }>;
}

export default function ObservabilityPage() {
  const { toast } = useToast();
  const [logs, setLogs] = useState<RequestLog[]>([]);
  const [metrics, setMetrics] = useState<MetricsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusClass, setStatusClass] = useState("all");
  const [method, setMethod] = useState("ALL");
  const [search, setSearch] = useState("");
  const [simulating, setSimulating] = useState(false);

  const [selectedLog, setSelectedLog] = useState<RequestLog | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [copiedCurl, setCopiedCurl] = useState(false);

  const queryLogs = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusClass !== "all") params.set("statusClass", statusClass);
    if (method !== "ALL") params.set("method", method);
    if (search.trim()) params.set("q", search.trim());

    const res = await fetch(`/api/logs?${params.toString()}`);
    if (!res.ok) throw new Error("Failed to fetch observability telemetry");
    return (await res.json()) as { logs?: RequestLog[]; metrics?: MetricsPayload };
  }, [method, search, statusClass]);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await queryLogs();
      setLogs(data.logs ?? []);
      setMetrics(data.metrics ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load logs.");
    } finally {
      setLoading(false);
    }
  }, [queryLogs]);

  useEffect(() => {
    let cancelled = false;
    queryLogs()
      .then((data) => {
        if (cancelled) return;
        setLogs(data.logs ?? []);
        setMetrics(data.metrics ?? null);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load logs.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [queryLogs]);

  const handleSimulateRequest = async () => {
    setSimulating(true);
    try {
      const res = await fetch("/api/logs", { method: "POST" });
      if (!res.ok) throw new Error("Failed to record trace");
      await fetchLogs();
      toast({ title: "Recorded live edge trace", variant: "success" });
    } catch {
      toast({ title: "Simulation failed", variant: "error" });
    } finally {
      setSimulating(false);
    }
  };

  const handleCopyCurl = async (log: RequestLog) => {
    const cmd = `curl -X ${log.method} "https://api.kestrel.dev${log.path}" -H "Authorization: Bearer kest_live_..."`;
    await navigator.clipboard.writeText(cmd);
    setCopiedCurl(true);
    setTimeout(() => setCopiedCurl(false), 1800);
  };

  const maxLatency = Math.max(100, ...(metrics?.series.map((s) => s.latency_ms) ?? [100]));
  const hoveredPoint = hoveredIdx !== null && metrics?.series[hoveredIdx] ? metrics.series[hoveredIdx] : null;

  const statusTone = (code: number): "success" | "warning" | "danger" => {
    if (code >= 500) return "danger";
    if (code >= 400) return "warning";
    return "success";
  };

  return (
    <AppShell
      title="Observability"
      description="Real-time edge request telemetry, tail latency, and trace inspection"
      actions={
        <Button size="sm" variant="primary" loading={simulating} onClick={handleSimulateRequest}>
          <Play className="h-3.5 w-3.5" />
          Send Test Request
        </Button>
      }
    >
      <div className="space-y-5">
        {error && <ErrorState message={error} onRetry={fetchLogs} />}

        {/* Telemetry Overview + Chart */}
        <section
          className="overflow-hidden rounded-lg border"
          style={{
            backgroundColor: "var(--bg-elevated)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div
            className="grid border-b sm:grid-cols-4"
            style={{
              borderColor: "var(--border-subtle)",
              backgroundColor: "var(--border-subtle)",
              gap: "1px",
            }}
          >
            {[
              { label: "Sampled Requests", val: String(metrics?.total ?? 0) },
              { label: "p50 Latency", val: `${metrics?.p50LatencyMs ?? 0} ms` },
              { label: "p95 Latency", val: `${metrics?.p95LatencyMs ?? 0} ms` },
              { label: "5xx Errors", val: String(metrics?.errorCount ?? 0) },
            ].map((stat) => (
              <div key={stat.label} className="p-3.5" style={{ backgroundColor: "var(--bg-elevated)" }}>
                <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                  {stat.label}
                </div>
                <div className="mt-1 font-mono text-[18px] font-semibold tabular-nums">
                  {stat.val}
                </div>
              </div>
            ))}
          </div>

          <div className="p-4">
            <div className="mb-3 flex items-center justify-between text-[12px]">
              <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                Request Latency Distribution (ms)
              </span>
              <span className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                {hoveredPoint
                  ? `HTTP ${hoveredPoint.status_code} · ${hoveredPoint.latency_ms}ms · ${formatTimeClock(hoveredPoint.created_at)}`
                  : "Hover a bar to inspect sample"}
              </span>
            </div>

            <div className="flex h-28 items-end gap-1.5">
              {(metrics?.series ?? []).map((pt, i) => {
                const heightPct = Math.max(8, Math.round((pt.latency_ms / maxLatency) * 100));
                const isError = pt.status_code >= 500;
                const isWarn = pt.status_code >= 400 && pt.status_code < 500;
                const barColor = isError
                  ? "var(--danger-fg)"
                  : isWarn
                  ? "var(--warning-fg)"
                  : hoveredIdx === i
                  ? "var(--accent)"
                  : "var(--text-primary)";

                return (
                  <button
                    key={`${pt.idx}-${pt.created_at}`}
                    type="button"
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    aria-label={`Request ${pt.idx}: ${pt.latency_ms}ms status ${pt.status_code}`}
                    className="group flex h-full flex-1 items-end focus:outline-none"
                  >
                    <div
                      className="w-full rounded-t-sm transition-all duration-150"
                      style={{
                        height: `${heightPct}%`,
                        backgroundColor: barColor,
                        opacity: hoveredIdx === null || hoveredIdx === i ? 0.88 : 0.35,
                      }}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {(["all", "2xx", "4xx", "5xx"] as const).map((cls) => {
              const active = statusClass === cls;
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setStatusClass(cls)}
                  className="h-7 rounded-md border px-2.5 font-mono text-[12px] transition-colors"
                  style={{
                    backgroundColor: active ? "var(--bg-active)" : "transparent",
                    borderColor: active ? "var(--border-strong)" : "transparent",
                    color: active ? "var(--text-primary)" : "var(--text-secondary)",
                  }}
                >
                  {cls === "all" ? "All Status" : cls}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-52">
              <Search
                className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5"
                style={{ color: "var(--text-muted)" }}
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search path or trace ID..."
                className="pl-8"
              />
            </div>

            <Select aria-label="Filter HTTP method" value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="ALL">All methods</option>
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PATCH">PATCH</option>
              <option value="DELETE">DELETE</option>
            </Select>
          </div>
        </div>

        {/* Logs Table */}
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
        ) : logs.length === 0 ? (
          <EmptyState
            icon={<Activity className="h-4 w-4" />}
            title="No request logs match your filters"
            description="Clear filters or send a test edge request to capture a fresh trace."
            action={
              <Button size="sm" variant="secondary" onClick={() => {
                setStatusClass("all");
                setMethod("ALL");
                setSearch("");
              }}>
                Reset Filters
              </Button>
            }
          />
        ) : (
          <div
            className="overflow-x-auto rounded-lg border"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr
                  className="border-b text-[11px] font-medium uppercase tracking-wider"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-subtle)",
                    color: "var(--text-muted)",
                  }}
                >
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Method</th>
                  <th className="px-4 py-2.5">Path</th>
                  <th className="px-4 py-2.5">Region</th>
                  <th className="px-4 py-2.5 text-right">Latency</th>
                  <th className="px-4 py-2.5 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {logs.map((log) => (
                  <tr
                    key={log.id}
                    onClick={() => setSelectedLog(log)}
                    className="cursor-pointer transition-colors hover:bg-[var(--bg-hover)]"
                  >
                    <td className="px-4 py-2.5">
                      <Badge tone={statusTone(log.status_code)} className="font-mono">
                        {log.status_code}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[12px]" style={{ color: "var(--text-secondary)" }}>
                      {log.method}
                    </td>
                    <td className="max-w-xs truncate px-4 py-2.5 font-mono text-[12px]">
                      {log.path}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[12px]" style={{ color: "var(--text-muted)" }}>
                      {log.region}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[12px] tabular-nums">
                      {log.latency_ms} ms
                    </td>
                    <td
                      className="px-4 py-2.5 text-right font-mono text-[12px] tabular-nums"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {formatTimeClock(log.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Trace Inspector Drawer */}
      <Drawer
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        subtitle={
          selectedLog ? (
            <span className="font-mono">
              {selectedLog.trace_id} · {selectedLog.region} · {selectedLog.latency_ms}ms
            </span>
          ) : null
        }
        title={
          selectedLog ? (
            <span className="font-mono text-[14px]">
              {selectedLog.method} {selectedLog.path}
            </span>
          ) : (
            "Trace"
          )
        }
      >
        {selectedLog && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Badge tone={statusTone(selectedLog.status_code)} className="font-mono">
                HTTP {selectedLog.status_code}
              </Badge>
              <Button size="sm" variant="secondary" onClick={() => handleCopyCurl(selectedLog)}>
                {copiedCurl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCurl ? "Copied cURL" : "Copy as cURL"}
              </Button>
            </div>

            <div>
              <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                Request Headers
              </h4>
              <pre
                className="overflow-x-auto rounded-lg border p-3 font-mono text-[12px]"
                style={{
                  backgroundColor: "var(--bg-code)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                {selectedLog.request_headers}
              </pre>
            </div>

            <div>
              <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                Request Payload
              </h4>
              <pre
                className="overflow-x-auto rounded-lg border p-3 font-mono text-[12px]"
                style={{
                  backgroundColor: "var(--bg-code)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                {selectedLog.request_body}
              </pre>
            </div>

            <div>
              <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                Response Body
              </h4>
              <pre
                className="overflow-x-auto rounded-lg border p-3 font-mono text-[12px]"
                style={{
                  backgroundColor: "var(--bg-code)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                {selectedLog.response_body}
              </pre>
            </div>
          </div>
        )}
      </Drawer>
    </AppShell>
  );
}
