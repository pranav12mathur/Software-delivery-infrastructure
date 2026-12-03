import { NextRequest, NextResponse } from "next/server";
import { getDb, resetDatabase } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getDb();
    const row = db.prepare("SELECT * FROM workspace_settings WHERE id = 1").get() as Record<string, unknown>;
    return NextResponse.json({
      settings: { ...row, strict_audit: Boolean(row.strict_audit) },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load settings" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const db = getDb();
    const current = db.prepare("SELECT * FROM workspace_settings WHERE id = 1").get() as Record<
      string,
      unknown
    >;

    const name = String(body.name ?? current.name).trim();
    const slug = String(body.slug ?? current.slug)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-");
    const primaryRegion = String(body.primary_region ?? current.primary_region).trim() || "iad1";
    const retentionDays = Number(body.retention_days ?? current.retention_days);
    const strictAudit =
      body.strict_audit !== undefined ? (body.strict_audit ? 1 : 0) : (current.strict_audit as number);

    if (!name || name.length < 2) {
      return NextResponse.json({ error: "Workspace name must be at least 2 characters." }, { status: 400 });
    }
    if (![7, 30, 90, 365].includes(retentionDays)) {
      return NextResponse.json({ error: "Retention days must be 7, 30, 90, or 365." }, { status: 400 });
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE workspace_settings
       SET name = ?, slug = ?, primary_region = ?, retention_days = ?, strict_audit = ?, updated_at = ?
       WHERE id = 1`
    ).run(name, slug, primaryRegion, retentionDays, strictAudit, now);

    const updated = db.prepare("SELECT * FROM workspace_settings WHERE id = 1").get() as Record<
      string,
      unknown
    >;
    return NextResponse.json({
      settings: { ...updated, strict_audit: Boolean(updated.strict_audit) },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save settings" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (body.action === "reset") {
      resetDatabase();
      return NextResponse.json({ reset: true });
    }
    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to reset database" },
      { status: 500 }
    );
  }
}
