import { NextRequest, NextResponse } from "next/server";
import { advanceBuildingDeployments, getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const action = body.action as string;

    const db = getDb();
    advanceBuildingDeployments(db);

    const existing = db.prepare("SELECT * FROM deployments WHERE id = ?").get(id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      return NextResponse.json({ error: "Deployment not found" }, { status: 404 });
    }

    if (action === "promote" || action === "rollback") {
      if (existing.status === "failed" || existing.status === "building") {
        return NextResponse.json(
          { error: `Cannot ${action} a deployment in '${existing.status}' state.` },
          { status: 400 }
        );
      }

      db.prepare("UPDATE deployments SET is_current_prod = 0 WHERE is_current_prod = 1").run();
      const extraLog = `\n[${new Date().toISOString().slice(11, 19)}] ${
        action === "rollback" ? "Instant rollback" : "Promoted"
      } -> active production alias updated.`;

      db.prepare(
        "UPDATE deployments SET environment = 'production', status = 'ready', is_current_prod = 1, build_logs = build_logs || ? WHERE id = ?"
      ).run(extraLog, id);
    } else {
      return NextResponse.json({ error: "Unsupported deployment action." }, { status: 400 });
    }

    const updated = db.prepare("SELECT * FROM deployments WHERE id = ?").get(id) as Record<string, unknown>;
    return NextResponse.json({
      deployment: { ...updated, is_current_prod: Boolean(updated.is_current_prod) },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update deployment" },
      { status: 500 }
    );
  }
}
