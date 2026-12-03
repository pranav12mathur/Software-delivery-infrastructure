import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const db = getDb();

  if (!q) {
    const issues = db
      .prepare("SELECT id, identifier, title, status, priority FROM issues ORDER BY updated_at DESC LIMIT 5")
      .all();
    const deployments = db
      .prepare("SELECT id, branch, environment, status, commit_sha FROM deployments ORDER BY created_at DESC LIMIT 4")
      .all();
    return NextResponse.json({ issues, deployments });
  }

  const pattern = `%${q}%`;
  const issues = db
    .prepare(
      "SELECT id, identifier, title, status, priority FROM issues WHERE identifier LIKE ? OR title LIKE ? ORDER BY updated_at DESC LIMIT 6"
    )
    .all(pattern, pattern);

  const deployments = db
    .prepare(
      "SELECT id, branch, environment, status, commit_sha FROM deployments WHERE id LIKE ? OR branch LIKE ? OR commit_message LIKE ? ORDER BY created_at DESC LIMIT 5"
    )
    .all(pattern, pattern, pattern);

  return NextResponse.json({ issues, deployments });
}
