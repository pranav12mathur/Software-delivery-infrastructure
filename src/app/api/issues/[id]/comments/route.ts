import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const commentBody = String(body.body ?? "").trim();
    const author = String(body.author ?? "Maya Lin").trim() || "Maya Lin";

    if (!commentBody) {
      return NextResponse.json({ error: "Comment cannot be empty." }, { status: 400 });
    }

    const db = getDb();
    const issue = db
      .prepare("SELECT id FROM issues WHERE id = ? OR identifier = ?")
      .get(Number(id) || -1, id) as { id: number } | undefined;

    if (!issue) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }

    const now = new Date().toISOString();
    const result = db
      .prepare("INSERT INTO issue_comments (issue_id, author, body, created_at) VALUES (?, ?, ?, ?)")
      .run(issue.id, author, commentBody, now);

    db.prepare("UPDATE issues SET updated_at = ? WHERE id = ?").run(now, issue.id);

    const comment = db
      .prepare("SELECT * FROM issue_comments WHERE id = ?")
      .get(result.lastInsertRowid);

    return NextResponse.json({ comment }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to post comment" },
      { status: 500 }
    );
  }
}
