import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    const statusClass = request.nextUrl.searchParams.get("statusClass");
    const method = request.nextUrl.searchParams.get("method");
    const q = request.nextUrl.searchParams.get("q")?.trim();

    const clauses: string[] = [];
    const params: Array<string | number> = [];

    if (statusClass === "2xx") {
      clauses.push("status_code >= 200 AND status_code < 300");
    } else if (statusClass === "4xx") {
      clauses.push("status_code >= 400 AND status_code < 500");
    } else if (statusClass === "5xx") {
      clauses.push("status_code >= 500");
    }

    if (method && method !== "ALL") {
      clauses.push("method = ?");
      params.push(method);
    }

    if (q) {
      clauses.push("(path LIKE ? OR trace_id LIKE ? OR region LIKE ?)");
      const like = `%${q}%`;
      params.push(like, like, like);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const logs = db
      .prepare(`SELECT * FROM request_logs ${where} ORDER BY id DESC LIMIT 80`)
      .all(...params) as Array<{ latency_ms: number; status_code: number }>;

    const allRecent = db
      .prepare("SELECT latency_ms, status_code, created_at FROM request_logs ORDER BY id DESC LIMIT 30")
      .all() as Array<{ latency_ms: number; status_code: number; created_at: string }>;

    const sorted = allRecent.map((r) => r.latency_ms).sort((a, b) => a - b);
    const p50 = sorted.length ? sorted[Math.floor(sorted.length * 0.5)] : 0;
    const p95 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : 0;
    const errors = allRecent.filter((r) => r.status_code >= 500).length;

    return NextResponse.json({
      logs,
      metrics: {
        total: allRecent.length,
        p50LatencyMs: p50,
        p95LatencyMs: p95,
        errorCount: errors,
        series: [...allRecent].reverse().map((r, i) => ({
          idx: i + 1,
          latency_ms: r.latency_ms,
          status_code: r.status_code,
          created_at: r.created_at,
        })),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load request logs" },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    const db = getDb();
    const samples = [
      { method: "GET", path: "/v1/deployments?limit=20", status: 200, latency: 17, region: "iad1" },
      { method: "POST", path: "/v1/webhooks/dispatch", status: 200, latency: 39, region: "fra1" },
      { method: "PATCH", path: "/v1/issues/KES-102", status: 200, latency: 24, region: "iad1" },
      { method: "GET", path: "/v1/observability/metrics", status: 200, latency: 29, region: "sfo1" },
      { method: "POST", path: "/v1/tokens/rotate", status: 401, latency: 11, region: "sfo1" },
      { method: "POST", path: "/v1/edge/revalidate", status: 201, latency: 52, region: "iad1" },
    ];
    const picked = samples[Math.floor(Math.random() * samples.length)];
    const traceId = `tr_${crypto.randomBytes(6).toString("hex")}`;
    const now = new Date().toISOString();

    const result = db
      .prepare(
        `INSERT INTO request_logs (trace_id, method, path, status_code, latency_ms, region, client_ip, request_headers, request_body, response_body, created_at)
         VALUES (?, ?, ?, ?, ?, ?, '203.0.113.19', ?, ?, ?, ?)`
      )
      .run(
        traceId,
        picked.method,
        picked.path,
        picked.status,
        picked.latency + Math.floor(Math.random() * 14),
        picked.region,
        JSON.stringify({ host: "api.kestrel.dev", "x-kestrel-region": picked.region }, null, 2),
        picked.method === "GET" ? "{}" : JSON.stringify({ trigger: "live_probe", trace: traceId }, null, 2),
        JSON.stringify(
          picked.status >= 400
            ? { error: { code: "unauthorized", message: "Invalid bearer signature" }, trace_id: traceId }
            : { ok: true, trace_id: traceId, region: picked.region },
          null,
          2
        ),
        now
      );

    const log = db.prepare("SELECT * FROM request_logs WHERE id = ?").get(result.lastInsertRowid);
    return NextResponse.json({ log }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to record trace" },
      { status: 500 }
    );
  }
}
