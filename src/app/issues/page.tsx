"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Circle,
  CircleDashed,
  Clock,
  Kanban,
  ListFilter,
  MessageSquare,
  Plus,
  Search,
  Send,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/shell/app-shell";
import { useTheme } from "@/components/providers/theme-provider";
import {
  Badge,
  Button,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  Select,
  SkeletonRow,
  Textarea,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatRelativeTime } from "@/lib/format";
import type { Issue, IssueComment, IssuePriority, IssueStatus } from "@/lib/types";

const STATUS_META: Record<IssueStatus, { label: string; icon: React.ReactNode }> = {
  backlog: {
    label: "Backlog",
    icon: <CircleDashed className="h-3.5 w-3.5" style={{ color: "var(--text-muted)" }} />,
  },
  todo: {
    label: "Todo",
    icon: <Circle className="h-3.5 w-3.5" style={{ color: "var(--text-secondary)" }} />,
  },
  in_progress: {
    label: "In Progress",
    icon: <Clock className="h-3.5 w-3.5" style={{ color: "var(--warning-fg)" }} />,
  },
  in_review: {
    label: "In Review",
    icon: <AlertCircle className="h-3.5 w-3.5" style={{ color: "var(--accent)" }} />,
  },
  done: {
    label: "Done",
    icon: <CheckCircle2 className="h-3.5 w-3.5" style={{ color: "var(--success-fg)" }} />,
  },
};

const PRIORITY_TONE: Record<IssuePriority, "danger" | "warning" | "info" | "neutral"> = {
  urgent: "danger",
  high: "warning",
  medium: "info",
  low: "neutral",
};

const ASSIGNEES = ["Maya Lin", "Daniel Cho", "Elena Vance", "Marcus Reid"];

function IssuesContent() {
  const searchParams = useSearchParams();
  const { density } = useTheme();
  const { toast } = useToast();

  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "board">("list");

  const [createOpen, setCreateOpen] = useState(() => searchParams.get("new") === "1");
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newStatus, setNewStatus] = useState<IssueStatus>("todo");
  const [newPriority, setNewPriority] = useState<IssuePriority>("medium");
  const [newAssignee, setNewAssignee] = useState("Maya Lin");
  const [newLabels, setNewLabels] = useState("dx");
  const [creating, setCreating] = useState(false);

  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [comments, setComments] = useState<IssueComment[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [savingDetail, setSavingDetail] = useState(false);

  const queryIssues = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (priorityFilter !== "all") params.set("priority", priorityFilter);
    if (searchQuery.trim()) params.set("q", searchQuery.trim());

    const res = await fetch(`/api/issues?${params.toString()}`);
    if (!res.ok) throw new Error("Unable to fetch issues from server.");
    return (await res.json()) as { issues?: Issue[] };
  }, [priorityFilter, searchQuery, statusFilter]);

  const fetchIssues = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await queryIssues();
      setIssues(data.issues ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load issues.");
    } finally {
      setLoading(false);
    }
  }, [queryIssues]);

  useEffect(() => {
    let cancelled = false;
    queryIssues()
      .then((data) => {
        if (cancelled) return;
        setIssues(data.issues ?? []);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load issues.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [queryIssues]);

  const openIssueDrawer = useCallback(async (identifierOrId: string | number) => {
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/issues/${identifierOrId}`);
      if (!res.ok) throw new Error("Failed to load issue details");
      const data = await res.json();
      setSelectedIssue(data.issue);
      setEditTitle(data.issue.title);
      setEditDesc(data.issue.description ?? "");
      setComments(data.comments ?? []);
    } catch {
      toast({ title: "Could not open issue", variant: "error" });
    } finally {
      setLoadingDetail(false);
    }
  }, [toast]);

  const openParam = searchParams.get("open");
  useEffect(() => {
    if (!openParam) return;
    let cancelled = false;
    fetch(`/api/issues/${openParam}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.issue) return;
        setSelectedIssue(data.issue);
        setEditTitle(data.issue.title);
        setEditDesc(data.issue.description ?? "");
        setComments(data.comments ?? []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [openParam]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;
      if (e.key.toLowerCase() === "c" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setCreateOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/issues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle,
          description: newDesc,
          status: newStatus,
          priority: newPriority,
          assignee: newAssignee,
          labels: newLabels
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create issue");

      setIssues((prev) => [data.issue, ...prev]);
      setCreateOpen(false);
      setNewTitle("");
      setNewDesc("");
      toast({
        title: `Created ${data.issue.identifier}`,
        description: data.issue.title,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Create failed",
        description: err instanceof Error ? err.message : "Could not save issue",
        variant: "error",
      });
    } finally {
      setCreating(false);
    }
  };

  const updateIssueField = async (
    issue: Issue,
    patch: Partial<Pick<Issue, "status" | "priority" | "assignee" | "title" | "description">>
  ) => {
    const previous = issues;
    setIssues((prev) => prev.map((i) => (i.id === issue.id ? { ...i, ...patch } : i)));
    if (selectedIssue?.id === issue.id) {
      setSelectedIssue((prev) => (prev ? { ...prev, ...patch } : prev));
    }

    try {
      const res = await fetch(`/api/issues/${issue.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error("Update failed");
      const data = await res.json();
      setIssues((prev) => prev.map((i) => (i.id === issue.id ? { ...i, ...data.issue } : i)));
    } catch {
      setIssues(previous);
      toast({ title: "Update failed — reverted", variant: "error" });
    }
  };

  const handleSaveDetails = async () => {
    if (!selectedIssue) return;
    setSavingDetail(true);
    await updateIssueField(selectedIssue, { title: editTitle, description: editDesc });
    setSavingDetail(false);
    toast({ title: `Saved ${selectedIssue.identifier}`, variant: "success" });
  };

  const handleDeleteIssue = async (issue: Issue) => {
    try {
      const res = await fetch(`/api/issues/${issue.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      setIssues((prev) => prev.filter((i) => i.id !== issue.id));
      setSelectedIssue(null);
      toast({ title: `Deleted ${issue.identifier}`, variant: "info" });
    } catch {
      toast({ title: "Delete failed", variant: "error" });
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIssue || !commentText.trim()) return;
    setPostingComment(true);
    try {
      const res = await fetch(`/api/issues/${selectedIssue.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: commentText, author: "Maya Lin" }),
      });
      if (!res.ok) throw new Error("Failed to post comment");
      const data = await res.json();
      setComments((prev) => [...prev, data.comment]);
      setIssues((prev) =>
        prev.map((i) =>
          i.id === selectedIssue.id ? { ...i, comment_count: (i.comment_count ?? 0) + 1 } : i
        )
      );
      setCommentText("");
    } catch {
      toast({ title: "Could not post comment", variant: "error" });
    } finally {
      setPostingComment(false);
    }
  };

  const groupedBoard = useMemo(() => {
    const cols: IssueStatus[] = ["todo", "in_progress", "in_review", "done"];
    return cols.map((status) => ({
      status,
      items: issues.filter((i) => i.status === status),
    }));
  }, [issues]);

  const rowPad = density === "compact" ? "py-2" : "py-3";

  return (
    <AppShell
      title="Issues"
      description="Cycle 24 · Engineering tasks and release blockers"
      actions={
        <Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          New Issue
        </Button>
      }
    >
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "All" },
                { id: "active", label: "Active" },
                { id: "in_progress", label: "In Progress" },
                { id: "in_review", label: "In Review" },
                { id: "done", label: "Done" },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className="h-7 rounded-md border px-2.5 text-[12px] font-medium transition-colors"
                  style={{
                    backgroundColor: active ? "var(--bg-active)" : "transparent",
                    borderColor: active ? "var(--border-strong)" : "transparent",
                    color: active ? "var(--text-primary)" : "var(--text-secondary)",
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-48 sm:w-56">
              <Search
                className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5"
                style={{ color: "var(--text-muted)" }}
              />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter issues..."
                className="pl-8"
              />
            </div>

            <Select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
            >
              <option value="all">All priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </Select>

            <div
              className="inline-flex rounded-md border p-0.5"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-subtle)",
              }}
            >
              <button
                type="button"
                onClick={() => setViewMode("list")}
                aria-label="List view"
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[12px]"
                style={{
                  backgroundColor: viewMode === "list" ? "var(--bg-elevated)" : "transparent",
                  color: viewMode === "list" ? "var(--text-primary)" : "var(--text-muted)",
                  boxShadow: viewMode === "list" ? "var(--shadow-sm)" : "none",
                }}
              >
                <ListFilter className="h-3.5 w-3.5" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode("board")}
                aria-label="Board view"
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[12px]"
                style={{
                  backgroundColor: viewMode === "board" ? "var(--bg-elevated)" : "transparent",
                  color: viewMode === "board" ? "var(--text-primary)" : "var(--text-muted)",
                  boxShadow: viewMode === "board" ? "var(--shadow-sm)" : "none",
                }}
              >
                <Kanban className="h-3.5 w-3.5" />
                Board
              </button>
            </div>
          </div>
        </div>

        {error && <ErrorState message={error} onRetry={fetchIssues} />}

        {/* Content */}
        {loading ? (
          <div
            className="overflow-hidden rounded-lg border"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <SkeletonRow columns={4} />
            <SkeletonRow columns={4} />
            <SkeletonRow columns={4} />
            <SkeletonRow columns={4} />
          </div>
        ) : issues.length === 0 ? (
          <EmptyState
            icon={<Circle className="h-4 w-4" />}
            title="No issues match these filters"
            description="Adjust your status, priority, or search query, or create a new issue for Cycle 24."
            action={
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setStatusFilter("all");
                    setPriorityFilter("all");
                    setSearchQuery("");
                  }}
                >
                  Clear filters
                </Button>
                <Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
                  New Issue
                </Button>
              </div>
            }
          />
        ) : viewMode === "list" ? (
          <div
            className="overflow-hidden rounded-lg border"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
              {issues.map((issue) => (
                <div
                  key={issue.id}
                  onClick={() => openIssueDrawer(issue.identifier)}
                  className={`flex cursor-pointer items-center justify-between gap-4 px-4 ${rowPad} transition-colors hover:bg-[var(--bg-hover)]`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span title={STATUS_META[issue.status].label} className="shrink-0">
                      {STATUS_META[issue.status].icon}
                    </span>
                    <span
                      className="w-16 shrink-0 font-mono text-[12px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {issue.identifier}
                    </span>
                    <span
                      className="truncate text-[13px] font-medium"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {issue.title}
                    </span>
                    <div className="hidden items-center gap-1.5 md:flex">
                      {issue.labels.slice(0, 2).map((lbl) => (
                        <span
                          key={lbl}
                          className="rounded border px-1.5 py-0.5 text-[11px]"
                          style={{
                            borderColor: "var(--border-subtle)",
                            color: "var(--text-secondary)",
                            backgroundColor: "var(--bg-subtle)",
                          }}
                        >
                          {lbl}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div
                    className="flex shrink-0 items-center gap-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {(issue.comment_count ?? 0) > 0 && (
                      <span
                        className="hidden items-center gap-1 text-[11px] sm:inline-flex"
                        style={{ color: "var(--text-muted)" }}
                      >
                        <MessageSquare className="h-3 w-3" />
                        {issue.comment_count}
                      </span>
                    )}
                    <Badge tone={PRIORITY_TONE[issue.priority]}>{issue.priority}</Badge>
                    <div className="relative hidden sm:inline-flex items-center">
                      <select
                        aria-label={`Change status for ${issue.identifier}`}
                        value={issue.status}
                        onChange={(e) =>
                          updateIssueField(issue, { status: e.target.value as IssueStatus })
                        }
                        className="kestrel-select h-7 w-[118px] appearance-none rounded border pl-2 pr-6 text-[12px] whitespace-nowrap transition-colors focus:border-[var(--accent)] focus:outline-none"
                        style={{
                          borderColor: "var(--border-subtle)",
                          backgroundColor: "var(--bg-canvas)",
                          color: "var(--text-secondary)",
                        }}
                      >
                        {Object.entries(STATUS_META).map(([key, meta]) => (
                          <option key={key} value={key}>
                            {meta.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        aria-hidden="true"
                        className="pointer-events-none absolute right-2 h-3 w-3"
                        style={{ color: "var(--text-muted)" }}
                      />
                    </div>
                    <span
                      className="hidden w-16 text-right font-mono text-[11px] lg:inline"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {formatRelativeTime(issue.updated_at)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {groupedBoard.map((col) => (
              <div
                key={col.status}
                className="flex flex-col rounded-lg border"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div
                  className="flex items-center justify-between border-b px-3 py-2.5"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <span className="flex items-center gap-2 text-[12px] font-semibold">
                    {STATUS_META[col.status].icon}
                    {STATUS_META[col.status].label}
                  </span>
                  <span className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                    {col.items.length}
                  </span>
                </div>
                <div className="space-y-2 p-2.5">
                  {col.items.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => openIssueDrawer(item.identifier)}
                      className="cursor-pointer rounded-md border p-3 transition-colors hover:border-[var(--border-strong)]"
                      style={{
                        backgroundColor: "var(--bg-elevated)",
                        borderColor: "var(--border-subtle)",
                        boxShadow: "var(--shadow-sm)",
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="font-mono text-[11px]"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {item.identifier}
                        </span>
                        <Badge tone={PRIORITY_TONE[item.priority]}>{item.priority}</Badge>
                      </div>
                      <p
                        className="mt-1.5 text-[13px] font-medium leading-snug"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {item.title}
                      </p>
                      <div
                        className="mt-2.5 flex items-center justify-between text-[11px]"
                        style={{ color: "var(--text-muted)" }}
                      >
                        <span>{item.assignee}</span>
                        <span>{formatRelativeTime(item.updated_at)}</span>
                      </div>
                    </div>
                  ))}
                  {col.items.length === 0 && (
                    <div
                      className="rounded-md border border-dashed py-6 text-center text-[12px]"
                      style={{
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-muted)",
                      }}
                    >
                      No items
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Issue Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Issue"
        description="Tip: press C anywhere in Issues to open this dialog."
      >
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
              Title
            </label>
            <Input
              required
              autoFocus
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Enforce strict regional timeout on edge health probe"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
              Description
            </label>
            <Textarea
              rows={3}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Context, acceptance criteria, or reproduction steps..."
            />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
                Status
              </label>
              <Select
                className="w-full"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as IssueStatus)}
              >
                {Object.entries(STATUS_META).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
                Priority
              </label>
              <Select
                className="w-full"
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as IssuePriority)}
              >
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </Select>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
                Assignee
              </label>
              <Select
                className="w-full"
                value={newAssignee}
                onChange={(e) => setNewAssignee(e.target.value)}
              >
                {ASSIGNEES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
              Labels (comma separated)
            </label>
            <Input
              value={newLabels}
              onChange={(e) => setNewLabels(e.target.value)}
              placeholder="reliability, edge"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={creating}>
              Create Issue
            </Button>
          </div>
        </form>
      </Modal>

      {/* Issue Detail Slide-over */}
      <Drawer
        open={Boolean(selectedIssue)}
        onClose={() => setSelectedIssue(null)}
        subtitle={
          selectedIssue ? (
            <span className="font-mono">
              {selectedIssue.identifier} · {selectedIssue.cycle}
            </span>
          ) : null
        }
        title={selectedIssue?.title ?? "Issue"}
      >
        {loadingDetail || !selectedIssue ? (
          <div className="space-y-3">
            <SkeletonRow columns={2} />
            <SkeletonRow columns={2} />
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
                  Status
                </label>
                <Select
                  className="w-full"
                  value={selectedIssue.status}
                  onChange={(e) =>
                    updateIssueField(selectedIssue, { status: e.target.value as IssueStatus })
                  }
                >
                  {Object.entries(STATUS_META).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
                  Priority
                </label>
                <Select
                  className="w-full"
                  value={selectedIssue.priority}
                  onChange={(e) =>
                    updateIssueField(selectedIssue, { priority: e.target.value as IssuePriority })
                  }
                >
                  <option value="urgent">Urgent</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium" style={{ color: "var(--text-muted)" }}>
                  Assignee
                </label>
                <Select
                  className="w-full"
                  value={selectedIssue.assignee}
                  onChange={(e) => updateIssueField(selectedIssue, { assignee: e.target.value })}
                >
                  {ASSIGNEES.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-2.5 border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
              <label className="block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
                Title & Specification
              </label>
              <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
              <Textarea rows={6} value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
              <div className="flex items-center justify-between pt-1">
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => handleDeleteIssue(selectedIssue)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
                <Button size="sm" variant="primary" loading={savingDetail} onClick={handleSaveDetails}>
                  Save Changes
                </Button>
              </div>
            </div>

            <div className="space-y-3 border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
              <h3 className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                Activity ({comments.length})
              </h3>
              <div className="space-y-2.5">
                {comments.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-lg border p-3 text-[13px]"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      borderColor: "var(--border-subtle)",
                    }}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium" style={{ color: "var(--text-primary)" }}>
                        {c.author}
                      </span>
                      <span style={{ color: "var(--text-muted)" }}>
                        {formatRelativeTime(c.created_at)}
                      </span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap" style={{ color: "var(--text-secondary)" }}>
                      {c.body}
                    </p>
                  </div>
                ))}
                {comments.length === 0 && (
                  <p className="text-[12px]" style={{ color: "var(--text-muted)" }}>
                    No comments yet. Leave a note for the cycle team.
                  </p>
                )}
              </div>

              <form onSubmit={handlePostComment} className="flex gap-2">
                <Input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write an engineering note..."
                />
                <Button type="submit" size="md" variant="secondary" loading={postingComment}>
                  <Send className="h-3.5 w-3.5" />
                  Post
                </Button>
              </form>
            </div>
          </div>
        )}
      </Drawer>
    </AppShell>
  );
}

export default function IssuesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-[13px]">Loading issues...</div>}>
      <IssuesContent />
    </Suspense>
  );
}
