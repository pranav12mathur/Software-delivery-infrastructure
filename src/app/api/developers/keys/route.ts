import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getDb();
    const keys = db
      .prepare("SELECT id, name, prefix, environment, last_used_at, created_at FROM api_keys ORDER BY created_at DESC")
      .all();
    return NextResponse.json({ keys });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load API keys" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const environment = body.environment === "test" ? "test" : "live";

    if (!name || name.length < 2) {
      return NextResponse.json({ error: "Key name must be at least 2 characters." }, { status: 400 });
    }

    const rawSecret = crypto.randomBytes(18).toString("hex");
    const fullToken = `kest_${environment}_${rawSecret}`;
    const prefix = `kest_${environment}_${rawSecret.slice(0, 4)}••••${rawSecret.slice(-4)}`;
    const keyHash = crypto.createHash("sha256").update(fullToken).digest("hex");
    const id = `key_${crypto.randomBytes(4).toString("hex")}`;
    const now = new Date().toISOString();

    const db = getDb();
    db.prepare(
      `INSERT INTO api_keys (id, name, prefix, key_hash, environment, last_used_at, created_at)
       VALUES (?, ?, ?, ?, ?, NULL, ?)`
    ).run(id, name, prefix, keyHash, environment, now);

    const created = db
      .prepare("SELECT id, name, prefix, environment, last_used_at, created_at FROM api_keys WHERE id = ?")
      .get(id);

    return NextResponse.json({ key: created, secret: fullToken }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create API key" },
      { status: 500 }
    );
  }
}
