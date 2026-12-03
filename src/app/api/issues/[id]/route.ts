import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import type { IssuePriority, IssueStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_STATUSES: IssueStatus[] = ["backlog", "todo", "in_progress", "in_review", "done"];
const VALID_PRIORITIES: IssuePriority[] = ["urgent", "high", "medium", "low"];

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const issue = db
      .prepare("SELECT * FROM issues WHERE id = ? OR identifier = ?")
      .get(Number(id) || -1, id) as Record<string, unknown> | undefined;

    if (!issue) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }

    const comments = db
      .prepare("SELECT * FROM issue_comments WHERE issue_id = ? ORDER BY created_at ASC")
      .all(issue.id as number);

    return NextResponse.json({
      issue: { ...issue, labels: JSON.parse((issue.labels as string) || "[]") },
      comments,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load issue" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const db = getDb();

    const existing = db
      .prepare("SELECT * FROM issues WHERE id = ? OR identifier = ?")
      .get(Number(id) || -1, id) as Record<string, unknown> | undefined;

    if (!existing) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }

    const title = body.title !== undefined ? String(body.title).trim() : (existing.title as string);
    if (!title || title.length < 3) {
      return NextResponse.json({ error: "Title must be at least 3 characters." }, { status: 400 });
    }
    const description =
      body.description !== undefined ? String(body.description) : (existing.description as string);
    const status =
      body.status && VALID_STATUSES.includes(body.status) ? body.status : (existing.status as string);
    const priority =
      body.priority && VALID_PRIORITIES.includes(body.priority)
        ? body.priority
        : (existing.priority as string);
    const assignee =
      body.assignee !== undefined ? String(body.assignee).trim() || "Unassigned" : (existing.assignee as string);
    const labels = Array.isArray(body.labels)
      ? JSON.stringify(body.labels.map((l: unknown) => String(l).trim()).filter(Boolean))
      : (existing.labels as string);

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE issues
       SET title = ?, description = ?, status = ?, priority = ?, assignee = ?, labels = ?, updated_at = ?
       WHERE id = ?`
    ).run(title, description, status, priority, assignee, labels, now, existing.id as number);

    const updated = db.prepare("SELECT * FROM issues WHERE id = ?").get(existing.id as number) as Record<
      string,
      unknown
    >;

    return NextResponse.json({
      issue: { ...updated, labels: JSON.parse((updated.labels as string) || "[]") },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update issue" },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const res = db
      .prepare("DELETE FROM issues WHERE id = ? OR identifier = ?")
      .run(Number(id) || -1, id);

    if (res.changes === 0) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete issue" },
      { status: 500 }
    );
  }
}
