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

export async function GET() {
  try {
    const db = getDb();
    const rows = db.prepare("SELECT * FROM webhooks ORDER BY created_at DESC").all() as Array<
      Record<string, unknown>
    >;
    return NextResponse.json({ webhooks: rows.map(mapWebhook) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch webhooks" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const url = String(body.url ?? "").trim();
    const description = String(body.description ?? "").trim();
    const events: string[] = Array.isArray(body.events)
      ? body.events.map((e: unknown) => String(e).trim()).filter(Boolean)
      : ["deployment.ready"];

    try {
      const parsed = new URL(url);
      if (!["https:", "http:"].includes(parsed.protocol)) throw new Error("Invalid protocol");
    } catch {
      return NextResponse.json({ error: "Provide a valid http:// or https:// endpoint URL." }, { status: 400 });
    }

    if (events.length === 0) {
      return NextResponse.json({ error: "Select at least one webhook event." }, { status: 400 });
    }

    const id = `wh_${crypto.randomBytes(4).toString("hex")}`;
    const now = new Date().toISOString();
    const db = getDb();

    db.prepare(
      `INSERT INTO webhooks (id, url, description, events, active, last_status, last_delivery_at, created_at)
       VALUES (?, ?, ?, ?, 1, NULL, NULL, ?)`
    ).run(id, url, description, JSON.stringify(events), now);

    const created = db.prepare("SELECT * FROM webhooks WHERE id = ?").get(id) as Record<string, unknown>;
    return NextResponse.json({ webhook: mapWebhook(created) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create webhook" },
      { status: 500 }
    );
  }
}
