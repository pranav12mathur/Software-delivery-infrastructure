import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import type { IssuePriority, IssueStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_STATUSES: IssueStatus[] = ["backlog", "todo", "in_progress", "in_review", "done"];
const VALID_PRIORITIES: IssuePriority[] = ["urgent", "high", "medium", "low"];

function parseIssueRow(row: Record<string, unknown>) {
  return {
    ...row,
    labels: JSON.parse((row.labels as string) || "[]"),
  };
}

export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    const status = request.nextUrl.searchParams.get("status");
    const priority = request.nextUrl.searchParams.get("priority");
    const search = request.nextUrl.searchParams.get("q")?.trim();

    const clauses: string[] = [];
    const params: Array<string> = [];

    if (status && status !== "all") {
      if (status === "active") {
        clauses.push("i.status IN ('todo', 'in_progress', 'in_review')");
      } else if (VALID_STATUSES.includes(status as IssueStatus)) {
        clauses.push("i.status = ?");
        params.push(status);
      }
    }

    if (priority && priority !== "all" && VALID_PRIORITIES.includes(priority as IssuePriority)) {
      clauses.push("i.priority = ?");
      params.push(priority);
    }

    if (search) {
      clauses.push("(i.identifier LIKE ? OR i.title LIKE ? OR i.assignee LIKE ?)");
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const rows = db
      .prepare(
        `SELECT i.*, COUNT(c.id) as comment_count
         FROM issues i
         LEFT JOIN issue_comments c ON c.issue_id = i.id
         ${where}
         GROUP BY i.id
         ORDER BY i.updated_at DESC`
      )
      .all(...params) as Array<Record<string, unknown>>;

    return NextResponse.json({ issues: rows.map(parseIssueRow) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load issues" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const title = String(body.title ?? "").trim();
    if (!title || title.length < 3) {
      return NextResponse.json({ error: "Issue title must be at least 3 characters." }, { status: 400 });
    }

    const status: IssueStatus = VALID_STATUSES.includes(body.status) ? body.status : "todo";
    const priority: IssuePriority = VALID_PRIORITIES.includes(body.priority) ? body.priority : "medium";
    const description = String(body.description ?? "").trim();
    const assignee = String(body.assignee ?? "Maya Lin").trim() || "Maya Lin";
    const cycle = String(body.cycle ?? "Cycle 24").trim() || "Cycle 24";
    const labels: string[] = Array.isArray(body.labels)
      ? body.labels.map((l: unknown) => String(l).trim()).filter(Boolean).slice(0, 5)
      : [];

    const db = getDb();
    const maxRow = db
      .prepare("SELECT COALESCE(MAX(CAST(SUBSTR(identifier, 5) AS INTEGER)), 100) as maxNum FROM issues")
      .get() as { maxNum: number };
    const identifier = `KES-${maxRow.maxNum + 1}`;
    const now = new Date().toISOString();

    const result = db
      .prepare(
        `INSERT INTO issues (identifier, title, description, status, priority, assignee, labels, cycle, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(identifier, title, description, status, priority, assignee, JSON.stringify(labels), cycle, now, now);

    const created = db.prepare("SELECT * FROM issues WHERE id = ?").get(result.lastInsertRowid) as Record<
      string,
      unknown
    >;

    return NextResponse.json({ issue: { ...parseIssueRow(created), comment_count: 0 } }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create issue" },
      { status: 500 }
    );
  }
}
