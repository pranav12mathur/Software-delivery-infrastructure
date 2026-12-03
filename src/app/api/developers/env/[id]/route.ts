import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const res = db.prepare("DELETE FROM env_vars WHERE id = ?").run(id);
    if (res.changes === 0) {
      return NextResponse.json({ error: "Environment variable not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete environment variable" },
      { status: 500 }
    );
  }
}
