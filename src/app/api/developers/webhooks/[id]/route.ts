import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

function mapWebhook(row: Record<string, unknown>) {
  return {
    ...row,
    events: JSON.parse((row.events as string) || "[]"),
    active: Boolean(row.active),
  };
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const db = getDb();

    const existing = db.prepare("SELECT * FROM webhooks WHERE id = ?").get(id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      return NextResponse.json({ error: "Webhook not found" }, { status: 404 });
    }

    if (body.action === "test") {
      const now = new Date().toISOString();
      const simulatedStatus = (existing.url as string).includes("fail") ? 502 : 200;
      db.prepare("UPDATE webhooks SET last_status = ?, last_delivery_at = ? WHERE id = ?").run(
        simulatedStatus,
        now,
        id
      );

      db.prepare(
        `INSERT INTO request_logs (trace_id, method, path, status_code, latency_ms, region, client_ip, request_headers, request_body, response_body, created_at)
         VALUES (?, 'POST', '/v1/webhooks/test-delivery', ?, 34, 'iad1', '127.0.0.1', ?, ?, ?, ?)`
      ).run(
        `tr_${crypto.randomBytes(6).toString("hex")}`,
        simulatedStatus,
        JSON.stringify({ "x-kestrel-webhook-id": id }, null, 2),
        JSON.stringify({ event: "webhook.ping", target: existing.url }, null, 2),
        JSON.stringify({ delivered: simulatedStatus === 200, status: simulatedStatus }, null, 2),
        now
      );
    } else if (typeof body.active === "boolean") {
      db.prepare("UPDATE webhooks SET active = ? WHERE id = ?").run(body.active ? 1 : 0, id);
    }

    const updated = db.prepare("SELECT * FROM webhooks WHERE id = ?").get(id) as Record<string, unknown>;
    return NextResponse.json({ webhook: mapWebhook(updated) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update webhook" },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const res = db.prepare("DELETE FROM webhooks WHERE id = ?").run(id);
    if (res.changes === 0) {
      return NextResponse.json({ error: "Webhook not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete webhook" },
      { status: 500 }
    );
  }
}
