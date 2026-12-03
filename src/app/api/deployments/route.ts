import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { advanceBuildingDeployments, getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

function mapDeployment(row: Record<string, unknown>) {
  return {
    ...row,
    is_current_prod: Boolean(row.is_current_prod),
  };
}

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    advanceBuildingDeployments(db);

    const env = request.nextUrl.searchParams.get("environment");
    const status = request.nextUrl.searchParams.get("status");
    const clauses: string[] = [];
    const params: string[] = [];

    if (env && env !== "all") {
      clauses.push("environment = ?");
      params.push(env);
    }
    if (status && status !== "all") {
      clauses.push("status = ?");
      params.push(status);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = db
      .prepare(`SELECT * FROM deployments ${where} ORDER BY created_at DESC`)
      .all(...params) as Array<Record<string, unknown>>;

    return NextResponse.json({ deployments: rows.map(mapDeployment) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch deployments" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const branch = String(body.branch ?? "main").trim() || "main";
    const environment = body.environment === "production" ? "production" : "preview";
    const commitMessage =
      String(body.commit_message ?? "").trim() || `chore(release): deploy ${branch} to ${environment}`;
    const region = String(body.region ?? "iad1").trim() || "iad1";
    const author = String(body.author ?? "Maya Lin").trim() || "Maya Lin";

    const id = `dpl_${crypto.randomBytes(3).toString("hex")}`;
    const sha = crypto.randomBytes(4).toString("hex").slice(0, 7);
    const now = new Date().toISOString();

    const initialLogs = [
      `[00:00.10] Queued build ${id} for github.com/acme/core-infra (${branch} @ ${sha})`,
      `[00:00.45] Assigned isolated build container in ${region}`,
      `[00:01.20] Restoring dependency layer cache...`,
    ].join("\n");

    const db = getDb();
    db.prepare(
      `INSERT INTO deployments (id, environment, branch, commit_sha, commit_message, author, status, is_current_prod, duration_ms, region, build_logs, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'building', 0, 0, ?, ?, ?)`
    ).run(id, environment, branch, sha, commitMessage, author, region, initialLogs, now);

    // Also record an API request log for the deployment trigger
    db.prepare(
      `INSERT INTO request_logs (trace_id, method, path, status_code, latency_ms, region, client_ip, request_headers, request_body, response_body, created_at)
       VALUES (?, 'POST', '/v1/deployments', 201, 68, ?, '198.51.100.42', ?, ?, ?, ?)`
    ).run(
      `tr_${crypto.randomBytes(6).toString("hex")}`,
      region,
      JSON.stringify({ host: "api.kestrel.dev", "x-kestrel-region": region }, null, 2),
      JSON.stringify({ branch, environment, region }, null, 2),
      JSON.stringify({ id, status: "building" }, null, 2),
      now
    );

    const created = db.prepare("SELECT * FROM deployments WHERE id = ?").get(id) as Record<string, unknown>;
    return NextResponse.json({ deployment: mapDeployment(created) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to trigger deployment" },
      { status: 500 }
    );
  }
}
