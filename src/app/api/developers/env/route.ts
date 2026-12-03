import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getDb();
    const envVars = db.prepare("SELECT * FROM env_vars ORDER BY key ASC").all();
    return NextResponse.json({ envVars });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load environment variables" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const key = String(body.key ?? "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, "_");
    const value = String(body.value ?? "");
    const environment = ["production", "preview", "development"].includes(body.environment)
      ? body.environment
      : "production";

    if (!key || key.length < 2) {
      return NextResponse.json({ error: "Variable key must be at least 2 characters." }, { status: 400 });
    }
    if (!value) {
      return NextResponse.json({ error: "Variable value cannot be empty." }, { status: 400 });
    }

    const id = `env_${crypto.randomBytes(4).toString("hex")}`;
    const now = new Date().toISOString();
    const db = getDb();

    db.prepare(
      `INSERT INTO env_vars (id, key, value, environment, updated_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(id, key, value, environment, now);

    const created = db.prepare("SELECT * FROM env_vars WHERE id = ?").get(id);
    return NextResponse.json({ envVar: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save environment variable" },
      { status: 500 }
    );
  }
}
