import { NextResponse } from "next/server";
import { advanceBuildingDeployments, getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getDb();
    advanceBuildingDeployments(db);

    const workspace = db.prepare("SELECT name, slug, primary_region FROM workspace_settings WHERE id = 1").get() as {
      name: string;
      slug: string;
      primary_region: string;
    };

    const issueStats = db
      .prepare(
        `SELECT
          COUNT(*) as total,
          SUM(CASE WHEN status IN ('todo','in_progress','in_review') THEN 1 ELSE 0 END) as active,
          SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) as done
         FROM issues`
      )
      .get() as { total: number; active: number; done: number };

    const activeProd = db
      .prepare(
        "SELECT id, branch, commit_sha, commit_message, region, duration_ms, created_at FROM deployments WHERE is_current_prod = 1 LIMIT 1"
      )
      .get() as Record<string, unknown> | undefined;

    const latencies = db
      .prepare("SELECT latency_ms, status_code FROM request_logs ORDER BY id DESC LIMIT 100")
      .all() as Array<{ latency_ms: number; status_code: number }>;

    const sortedLatencies = latencies.map((l) => l.latency_ms).sort((a, b) => a - b);
    const p95Latency =
      sortedLatencies.length > 0
        ? sortedLatencies[Math.min(sortedLatencies.length - 1, Math.floor(sortedLatencies.length * 0.95))]
        : 0;
    const errorCount = latencies.filter((l) => l.status_code >= 500).length;
    const errorRate = latencies.length > 0 ? Number(((errorCount / latencies.length) * 100).toFixed(2)) : 0;

    return NextResponse.json({
      status: "operational",
      workspace,
      issues: issueStats,
      productionDeployment: activeProd ?? null,
      observability: {
        p95LatencyMs: p95Latency,
        errorRatePct: errorRate,
        sampleCount: latencies.length,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Health check failed" },
      { status: 500 }
    );
  }
}
