import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "kestrel.db");

declare global {
  var __kestrelDb: DatabaseSync | undefined;
}

function createSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS workspace_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      primary_region TEXT NOT NULL,
      retention_days INTEGER NOT NULL,
      strict_audit INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS issues (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      identifier TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL,
      priority TEXT NOT NULL,
      assignee TEXT NOT NULL,
      labels TEXT NOT NULL DEFAULT '[]',
      cycle TEXT NOT NULL DEFAULT 'Cycle 24',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS issue_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      issue_id INTEGER NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
      author TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS deployments (
      id TEXT PRIMARY KEY,
      environment TEXT NOT NULL,
      branch TEXT NOT NULL,
      commit_sha TEXT NOT NULL,
      commit_message TEXT NOT NULL,
      author TEXT NOT NULL,
      status TEXT NOT NULL,
      is_current_prod INTEGER NOT NULL DEFAULT 0,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      region TEXT NOT NULL,
      build_logs TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS request_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trace_id TEXT NOT NULL,
      method TEXT NOT NULL,
      path TEXT NOT NULL,
      status_code INTEGER NOT NULL,
      latency_ms INTEGER NOT NULL,
      region TEXT NOT NULL,
      client_ip TEXT NOT NULL,
      request_headers TEXT NOT NULL,
      request_body TEXT NOT NULL,
      response_body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS api_keys (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      prefix TEXT NOT NULL,
      key_hash TEXT NOT NULL,
      environment TEXT NOT NULL,
      last_used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS webhooks (
      id TEXT PRIMARY KEY,
      url TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      events TEXT NOT NULL DEFAULT '[]',
      active INTEGER NOT NULL DEFAULT 1,
      last_status INTEGER,
      last_delivery_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS env_vars (
      id TEXT PRIMARY KEY,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      environment TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
}

function isoAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

export function seedDatabase(db: DatabaseSync) {
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO workspace_settings (id, name, slug, primary_region, retention_days, strict_audit, updated_at)
    VALUES (1, ?, ?, ?, ?, ?, ?)
  `).run("Acme Core Infra", "acme-core", "iad1", 30, 1, now);

  const issues = [
    {
      identifier: "KES-101",
      title: "Enforce idempotency-key window across webhook retry queue",
      description:
        "Ensure duplicate delivery attempts within a 24h TTL reuse the initial response snapshot instead of re-invoking downstream worker handlers.\n\nAcceptance criteria:\n- Store SHA-256 request digest alongside key\n- Return `X-Idempotent-Replayed: true` header on replay\n- Add regression test covering concurrent bursts",
      status: "in_progress",
      priority: "urgent",
      assignee: "Maya Lin",
      labels: JSON.stringify(["reliability", "webhooks"]),
      cycle: "Cycle 24",
      created_at: isoAgo(1420),
      updated_at: isoAgo(18),
    },
    {
      identifier: "KES-102",
      title: "Zero-downtime edge routing failover for iad1 -> fra1",
      description:
        "When upstream health checks fail 3 consecutive probes within 10s, shift regional ingress traffic automatically without dropping active WebSocket connections.",
      status: "in_review",
      priority: "high",
      assignee: "Daniel Cho",
      labels: JSON.stringify(["edge", "networking"]),
      cycle: "Cycle 24",
      created_at: isoAgo(2160),
      updated_at: isoAgo(44),
    },
    {
      identifier: "KES-103",
      title: "Stream build output chunks with monotonic sequence offsets",
      description:
        "Prevent out-of-order log lines during parallel Turbopack asset compilation by tagging each chunk with a monotonic frame index.",
      status: "todo",
      priority: "high",
      assignee: "Elena Vance",
      labels: JSON.stringify(["builds", "dx"]),
      cycle: "Cycle 24",
      created_at: isoAgo(2880),
      updated_at: isoAgo(95),
    },
    {
      identifier: "KES-104",
      title: "Add scoped token rotation audit trail in developer settings",
      description:
        "Emit structured audit events whenever a live API token is created, rotated, or revoked so SOC2 exports include actor IP and token prefix.",
      status: "todo",
      priority: "medium",
      assignee: "Marcus Reid",
      labels: JSON.stringify(["security", "api"]),
      cycle: "Cycle 24",
      created_at: isoAgo(3400),
      updated_at: isoAgo(210),
    },
    {
      identifier: "KES-105",
      title: "Reduce cold-start memory footprint of edge middleware runtime",
      description:
        "Lazy-load OpenTelemetry exporter modules only when trace sampling is active for the incoming request.",
      status: "done",
      priority: "medium",
      assignee: "Maya Lin",
      labels: JSON.stringify(["performance", "edge"]),
      cycle: "Cycle 24",
      created_at: isoAgo(4900),
      updated_at: isoAgo(360),
    },
    {
      identifier: "KES-106",
      title: "Support wildcard origin matching on preview branch CORS policy",
      description:
        "Allow `https://*-acme.kestrel.app` preview URLs without loosening production strict-origin constraints.",
      status: "backlog",
      priority: "low",
      assignee: "Elena Vance",
      labels: JSON.stringify(["dx", "security"]),
      cycle: "Cycle 25",
      created_at: isoAgo(5600),
      updated_at: isoAgo(720),
    },
    {
      identifier: "KES-107",
      title: "Expose p99 tail-latency percentiles on /v1/observability/metrics",
      description:
        "Aggregate HDR histogram buckets per region so the observability panel displays p50, p95, and p99 without full table scans.",
      status: "in_progress",
      priority: "high",
      assignee: "Daniel Cho",
      labels: JSON.stringify(["observability"]),
      cycle: "Cycle 24",
      created_at: isoAgo(900),
      updated_at: isoAgo(32),
    },
  ];

  const insertIssue = db.prepare(`
    INSERT INTO issues (identifier, title, description, status, priority, assignee, labels, cycle, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  let firstIssueId: number | bigint = 1;
  for (let i = 0; i < issues.length; i++) {
    const item = issues[i];
    const res = insertIssue.run(
      item.identifier,
      item.title,
      item.description,
      item.status,
      item.priority,
      item.assignee,
      item.labels,
      item.cycle,
      item.created_at,
      item.updated_at
    );
    if (i === 0) {
      firstIssueId = res.lastInsertRowid;
    }
  }

  db.prepare(`
    INSERT INTO issue_comments (issue_id, author, body, created_at)
    VALUES (?, ?, ?, ?)
  `).run(firstIssueId, "Daniel Cho", "Verified Redis Lua script handles concurrent replay bursts under 2ms.", isoAgo(65));

  db.prepare(`
    INSERT INTO issue_comments (issue_id, author, body, created_at)
    VALUES (?, ?, ?, ?)
  `).run(firstIssueId, "Maya Lin", "Adding integration test coverage in `webhooks/replay.spec.ts` next.", isoAgo(22));

  const deployments = [
    {
      id: "dpl_9f4a21",
      environment: "production",
      branch: "main",
      commit_sha: "a84f91c",
      commit_message: "perf(edge): lazy-load OTel exporter when sampling disabled",
      author: "Maya Lin",
      status: "ready",
      is_current_prod: 1,
      duration_ms: 28400,
      region: "iad1",
      build_logs: [
        "[00:00.12] Cloning repository github.com/acme/core-infra (main @ a84f91c)",
        "[00:02.40] Restoring build cache key kestrel-next16-iad1-48f1a",
        "[00:06.15] Installing production dependencies (0 vulnerabilities)",
        "[00:12.88] Compiling TypeScript & Next.js App Router routes...",
        "[00:21.34] Optimizing edge middleware bundle (41.2 kB gzipped)",
        "[00:25.90] Running post-build smoke assertions (/api/health -> 200 OK)",
        "[00:28.40] Alias acme-core.kestrel.app promoted cleanly across 18 edge PoPs.",
      ].join("\n"),
      created_at: isoAgo(42),
    },
    {
      id: "dpl_8c2b10",
      environment: "preview",
      branch: "feat/idempotent-webhooks",
      commit_sha: "e41d09b",
      commit_message: "feat(webhooks): enforce 24h idempotency-key replay window",
      author: "Maya Lin",
      status: "ready",
      is_current_prod: 0,
      duration_ms: 31200,
      region: "iad1",
      build_logs: [
        "[00:00.14] Cloning repository github.com/acme/core-infra (feat/idempotent-webhooks @ e41d09b)",
        "[00:03.02] Cache hit for node_modules (sha256:9b21e4)",
        "[00:14.77] Building preview bundle...",
        "[00:27.55] Running integration suite (42/42 passed)",
        "[00:31.20] Preview ready at https://feat-idempotent-webhooks.kestrel.app",
      ].join("\n"),
      created_at: isoAgo(118),
    },
    {
      id: "dpl_7a19e4",
      environment: "production",
      branch: "main",
      commit_sha: "77c3b20",
      commit_message: "fix(ingress): drain keep-alive sockets gracefully on SIGTERM",
      author: "Daniel Cho",
      status: "ready",
      is_current_prod: 0,
      duration_ms: 29800,
      region: "fra1",
      build_logs: [
        "[00:00.11] Cloning repository github.com/acme/core-infra (main @ 77c3b20)",
        "[00:15.20] Compiling server & edge artifacts...",
        "[00:29.80] Deployment ready.",
      ].join("\n"),
      created_at: isoAgo(410),
    },
    {
      id: "dpl_6e02c8",
      environment: "preview",
      branch: "exp/hdr-histogram",
      commit_sha: "391a8d2",
      commit_message: "wip(metrics): HDR histogram aggregation worker",
      author: "Daniel Cho",
      status: "failed",
      is_current_prod: 0,
      duration_ms: 19400,
      region: "sfo1",
      build_logs: [
        "[00:00.18] Cloning repository github.com/acme/core-infra (exp/hdr-histogram @ 391a8d2)",
        "[00:09.41] Compiling TypeScript...",
        "[00:18.92] ERROR in src/lib/metrics/hdr.ts(44,12): Type 'bigint' is not assignable to type 'number'.",
        "[00:19.40] Build exited with code 1.",
      ].join("\n"),
      created_at: isoAgo(840),
    },
  ];

  const insertDeployment = db.prepare(`
    INSERT INTO deployments (id, environment, branch, commit_sha, commit_message, author, status, is_current_prod, duration_ms, region, build_logs, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const d of deployments) {
    insertDeployment.run(
      d.id,
      d.environment,
      d.branch,
      d.commit_sha,
      d.commit_message,
      d.author,
      d.status,
      d.is_current_prod,
      d.duration_ms,
      d.region,
      d.build_logs,
      d.created_at
    );
  }

  const logEntries: Array<{
    method: string;
    path: string;
    status: number;
    latency: number;
    region: string;
    minsAgo: number;
  }> = [
    { method: "GET", path: "/v1/deployments?env=production", status: 200, latency: 18, region: "iad1", minsAgo: 2 },
    { method: "POST", path: "/v1/webhooks/dispatch", status: 200, latency: 41, region: "iad1", minsAgo: 5 },
    { method: "GET", path: "/v1/issues?cycle=24", status: 200, latency: 14, region: "fra1", minsAgo: 9 },
    { method: "POST", path: "/v1/deployments", status: 201, latency: 86, region: "iad1", minsAgo: 15 },
    { method: "GET", path: "/v1/tokens/verify", status: 401, latency: 9, region: "sfo1", minsAgo: 21 },
    { method: "PATCH", path: "/v1/issues/KES-101", status: 200, latency: 23, region: "iad1", minsAgo: 28 },
    { method: "GET", path: "/v1/observability/metrics", status: 200, latency: 32, region: "fra1", minsAgo: 35 },
    { method: "POST", path: "/v1/webhooks/dispatch", status: 429, latency: 12, region: "sfo1", minsAgo: 44 },
    { method: "GET", path: "/v1/deployments/dpl_9f4a21", status: 200, latency: 16, region: "iad1", minsAgo: 53 },
    { method: "POST", path: "/v1/edge/purge", status: 200, latency: 64, region: "iad1", minsAgo: 68 },
    { method: "GET", path: "/v1/env-vars", status: 200, latency: 15, region: "fra1", minsAgo: 82 },
    { method: "POST", path: "/v1/deployments/dpl_6e02c8/retry", status: 500, latency: 142, region: "sfo1", minsAgo: 97 },
  ];

  const insertLog = db.prepare(`
    INSERT INTO request_logs (trace_id, method, path, status_code, latency_ms, region, client_ip, request_headers, request_body, response_body, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  logEntries.forEach((entry, idx) => {
    const traceId = `tr_${crypto.createHash("sha1").update(`seed-${idx}`).digest("hex").slice(0, 12)}`;
    const reqHeaders = JSON.stringify(
      {
        host: "api.kestrel.dev",
        "x-kestrel-region": entry.region,
        "content-type": "application/json",
        authorization: "Bearer kest_live_••••••••4f91",
      },
      null,
      2
    );
    const reqBody =
      entry.method === "GET"
        ? "{}"
        : JSON.stringify({ workspace: "acme-core", trace: traceId }, null, 2);
    const resBody =
      entry.status >= 400
        ? JSON.stringify(
            {
              error: {
                code: entry.status === 401 ? "invalid_token" : entry.status === 429 ? "rate_limited" : "upstream_build_error",
                message:
                  entry.status === 401
                    ? "API token expired or revoked."
                    : entry.status === 429
                    ? "Rate limit exceeded; retry after 12s."
                    : "Build worker returned exit code 1 during TypeScript check.",
              },
              trace_id: traceId,
            },
            null,
            2
          )
        : JSON.stringify({ ok: true, trace_id: traceId, region: entry.region }, null, 2);

    insertLog.run(
      traceId,
      entry.method,
      entry.path,
      entry.status,
      entry.latency,
      entry.region,
      `198.51.100.${10 + idx}`,
      reqHeaders,
      reqBody,
      resBody,
      isoAgo(entry.minsAgo)
    );
  });

  db.prepare(`
    INSERT INTO api_keys (id, name, prefix, key_hash, environment, last_used_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    "key_01",
    "Production CI Runner",
    "kest_live_91a8••••4f91",
    crypto.createHash("sha256").update("seed-live-key").digest("hex"),
    "live",
    isoAgo(4),
    isoAgo(10200)
  );

  db.prepare(`
    INSERT INTO api_keys (id, name, prefix, key_hash, environment, last_used_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    "key_02",
    "Staging Integration Suite",
    "kest_test_38c2••••9d12",
    crypto.createHash("sha256").update("seed-test-key").digest("hex"),
    "test",
    isoAgo(65),
    isoAgo(4300)
  );

  db.prepare(`
    INSERT INTO webhooks (id, url, description, events, active, last_status, last_delivery_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    "wh_01",
    "https://hooks.acme.dev/kestrel/deployments",
    "Notify #eng-releases on production promotions & failures",
    JSON.stringify(["deployment.ready", "deployment.failed", "deployment.rolled_back"]),
    1,
    200,
    isoAgo(42),
    isoAgo(8400)
  );

  db.prepare(`
    INSERT INTO webhooks (id, url, description, events, active, last_status, last_delivery_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    "wh_02",
    "https://pager.acme.dev/ingest/kestrel",
    "Escalate urgent cycle regressions to on-call rotation",
    JSON.stringify(["issue.created", "issue.priority_urgent"]),
    1,
    200,
    isoAgo(310),
    isoAgo(6200)
  );

  const envVars = [
    { id: "env_01", key: "DATABASE_URL", value: "postgres://prod-pool.internal:5432/kestrel", environment: "production" },
    { id: "env_02", key: "EDGE_SIGNING_SECRET", value: "whsec_91f48ab92c11d49a8f3e", environment: "production" },
    { id: "env_03", key: "OTEL_SAMPLING_RATE", value: "0.25", environment: "production" },
    { id: "env_04", key: "PREVIEW_API_ORIGIN", value: "https://staging-api.acme.dev", environment: "preview" },
  ];

  const insertEnv = db.prepare(`
    INSERT INTO env_vars (id, key, value, environment, updated_at)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const e of envVars) {
    insertEnv.run(e.id, e.key, e.value, e.environment, isoAgo(300));
  }
}

export function getDb(): DatabaseSync {
  if (!globalThis.__kestrelDb) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const db = new DatabaseSync(DB_PATH);
    createSchema(db);
    const row = db.prepare("SELECT COUNT(*) as count FROM workspace_settings").get() as { count: number };
    if (row.count === 0) {
      seedDatabase(db);
    }
    globalThis.__kestrelDb = db;
  }
  return globalThis.__kestrelDb;
}

export function resetDatabase() {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(`
      DELETE FROM issue_comments;
      DELETE FROM issues;
      DELETE FROM deployments;
      DELETE FROM request_logs;
      DELETE FROM api_keys;
      DELETE FROM webhooks;
      DELETE FROM env_vars;
      DELETE FROM workspace_settings;
      DELETE FROM sqlite_sequence;
    `);
    seedDatabase(db);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

/**
 * Transitions any deployments in 'building' state older than 3 seconds to 'ready'
 * so asynchronous deployment pipelines progress realistically across reloads.
 */
export function advanceBuildingDeployments(db: DatabaseSync) {
  const building = db
    .prepare("SELECT id, branch, environment, created_at, build_logs FROM deployments WHERE status = 'building'")
    .all() as Array<{
    id: string;
    branch: string;
    environment: string;
    created_at: string;
    build_logs: string;
  }>;

  const now = Date.now();
  for (const d of building) {
    const elapsed = now - new Date(d.created_at).getTime();
    if (elapsed >= 3000) {
      const duration = Math.min(34000, Math.max(14200, Math.round(elapsed + 14000)));
      const completionLogs =
        d.build_logs +
        `\n[00:08.15] Compiling TypeScript & bundling server routes...` +
        `\n[00:13.42] Edge verification checks passed (200 OK).` +
        `\n[00:${(duration / 1000).toFixed(2)}] Deployment ${d.id} ready (${d.environment}).`;

      if (d.environment === "production") {
        db.prepare("UPDATE deployments SET is_current_prod = 0 WHERE is_current_prod = 1").run();
      }
      db.prepare(
        "UPDATE deployments SET status = 'ready', duration_ms = ?, build_logs = ?, is_current_prod = ? WHERE id = ?"
      ).run(duration, completionLogs, d.environment === "production" ? 1 : 0, d.id);
    }
  }
}
