"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Plus,
  Send,
  Trash2,
  Webhook,
} from "lucide-react";
import { AppShell } from "@/components/shell/app-shell";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  Select,
  SkeletonRow,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatRelativeTime } from "@/lib/format";
import type { ApiKey, EnvVar, WebhookEndpoint } from "@/lib/types";

type TabId = "keys" | "webhooks" | "env";

const AVAILABLE_EVENTS = [
  "deployment.ready",
  "deployment.failed",
  "deployment.rolled_back",
  "issue.created",
  "issue.priority_urgent",
];

export default function DevelopersPage() {
  const { toast } = useToast();
  const [tab, setTab] = useState<TabId>("keys");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [webhooks, setWebhooks] = useState<WebhookEndpoint[]>([]);
  const [envVars, setEnvVars] = useState<EnvVar[]>([]);

  // Create API Key state
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [keyName, setKeyName] = useState("");
  const [keyEnv, setKeyEnv] = useState<"live" | "test">("live");
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [creatingKey, setCreatingKey] = useState(false);

  // Create Webhook state
  const [whModalOpen, setWhModalOpen] = useState(false);
  const [whUrl, setWhUrl] = useState("");
  const [whDesc, setWhDesc] = useState("");
  const [whEvents, setWhEvents] = useState<string[]>(["deployment.ready", "deployment.failed"]);
  const [creatingWh, setCreatingWh] = useState(false);

  // Create Env Var state
  const [envModalOpen, setEnvModalOpen] = useState(false);
  const [envKey, setEnvKey] = useState("");
  const [envVal, setEnvVal] = useState("");
  const [envScope, setEnvScope] = useState<"production" | "preview" | "development">("production");
  const [creatingEnv, setCreatingEnv] = useState(false);
  const [revealedEnvIds, setRevealedEnvIds] = useState<Record<string, boolean>>({});

  const queryAll = useCallback(async () => {
    const [kRes, wRes, eRes] = await Promise.all([
      fetch("/api/developers/keys"),
      fetch("/api/developers/webhooks"),
      fetch("/api/developers/env"),
    ]);
    if (!kRes.ok || !wRes.ok || !eRes.ok) {
      throw new Error("Failed to load developer configuration.");
    }
    const [kJson, wJson, eJson] = await Promise.all([kRes.json(), wRes.json(), eRes.json()]);
    return {
      keys: (kJson.keys ?? []) as ApiKey[],
      webhooks: (wJson.webhooks ?? []) as WebhookEndpoint[],
      envVars: (eJson.envVars ?? []) as EnvVar[],
    };
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await queryAll();
      setKeys(data.keys);
      setWebhooks(data.webhooks);
      setEnvVars(data.envVars);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load developer settings.");
    } finally {
      setLoading(false);
    }
  }, [queryAll]);

  useEffect(() => {
    let cancelled = false;
    queryAll()
      .then((data) => {
        if (cancelled) return;
        setKeys(data.keys);
        setWebhooks(data.webhooks);
        setEnvVars(data.envVars);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load developer settings.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [queryAll]);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingKey(true);
    try {
      const res = await fetch("/api/developers/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: keyName, environment: keyEnv }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create API key");
      setKeys((prev) => [data.key, ...prev]);
      setCreatedSecret(data.secret);
      setKeyModalOpen(false);
      setKeyName("");
      toast({ title: "API token issued", variant: "success" });
    } catch (err) {
      toast({
        title: "Could not issue API token",
        description: err instanceof Error ? err.message : "Invalid input",
        variant: "error",
      });
    } finally {
      setCreatingKey(false);
    }
  };

  const handleRevokeKey = async (id: string) => {
    try {
      const res = await fetch(`/api/developers/keys/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to revoke key");
      setKeys((prev) => prev.filter((k) => k.id !== id));
      toast({ title: "API key revoked", variant: "info" });
    } catch {
      toast({ title: "Failed to revoke API key", variant: "error" });
    }
  };

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingWh(true);
    try {
      const res = await fetch("/api/developers/webhooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: whUrl, description: whDesc, events: whEvents }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create webhook");
      setWebhooks((prev) => [data.webhook, ...prev]);
      setWhModalOpen(false);
      setWhUrl("");
      setWhDesc("");
      toast({ title: "Webhook endpoint registered", variant: "success" });
    } catch (err) {
      toast({
        title: "Invalid webhook configuration",
        description: err instanceof Error ? err.message : "Failed to save",
        variant: "error",
      });
    } finally {
      setCreatingWh(false);
    }
  };

  const handleWebhookAction = async (wh: WebhookEndpoint, payload: { action?: "test"; active?: boolean }) => {
    try {
      const res = await fetch(`/api/developers/webhooks/${wh.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setWebhooks((prev) => prev.map((item) => (item.id === wh.id ? data.webhook : item)));
      if (payload.action === "test") {
        toast({
          title: `Test event delivered (HTTP ${data.webhook.last_status})`,
          variant: data.webhook.last_status === 200 ? "success" : "error",
        });
      }
    } catch {
      toast({ title: "Webhook operation failed", variant: "error" });
    }
  };

  const handleDeleteWebhook = async (id: string) => {
    try {
      const res = await fetch(`/api/developers/webhooks/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      setWebhooks((prev) => prev.filter((w) => w.id !== id));
      toast({ title: "Webhook endpoint removed", variant: "info" });
    } catch {
      toast({ title: "Could not delete webhook", variant: "error" });
    }
  };

  const handleCreateEnv = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingEnv(true);
    try {
      const res = await fetch("/api/developers/env", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: envKey, value: envVal, environment: envScope }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add variable");
      setEnvVars((prev) => [...prev, data.envVar].sort((a, b) => a.key.localeCompare(b.key)));
      setEnvModalOpen(false);
      setEnvKey("");
      setEnvVal("");
      toast({ title: `Added ${data.envVar.key}`, variant: "success" });
    } catch (err) {
      toast({
        title: "Failed to save variable",
        description: err instanceof Error ? err.message : "Validation error",
        variant: "error",
      });
    } finally {
      setCreatingEnv(false);
    }
  };

  const handleDeleteEnv = async (id: string) => {
    try {
      const res = await fetch(`/api/developers/env/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed");
      setEnvVars((prev) => prev.filter((e) => e.id !== id));
      toast({ title: "Environment variable deleted", variant: "info" });
    } catch {
      toast({ title: "Could not remove variable", variant: "error" });
    }
  };

  return (
    <AppShell
      title="Developers"
      description="Scoped API tokens, signed webhooks, and encrypted runtime secrets"
      actions={
        tab === "keys" ? (
          <Button size="sm" variant="primary" onClick={() => setKeyModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Create API Key
          </Button>
        ) : tab === "webhooks" ? (
          <Button size="sm" variant="primary" onClick={() => setWhModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add Endpoint
          </Button>
        ) : (
          <Button size="sm" variant="primary" onClick={() => setEnvModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add Variable
          </Button>
        )
      }
    >
      <div className="space-y-5">
        {/* Tabs */}
        <div className="flex items-center gap-1 border-b" style={{ borderColor: "var(--border-subtle)" }}>
          {(
            [
              { id: "keys", label: "API Keys", count: keys.length },
              { id: "webhooks", label: "Webhooks", count: webhooks.length },
              { id: "env", label: "Environment Variables", count: envVars.length },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className="relative flex items-center gap-2 border-b-2 px-3 pb-2.5 pt-1 text-[13px] font-medium transition-colors"
                style={{
                  borderColor: active ? "var(--text-primary)" : "transparent",
                  color: active ? "var(--text-primary)" : "var(--text-muted)",
                }}
              >
                {item.label}
                <span className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* One-time API secret reveal banner */}
        {createdSecret && (
          <div
            className="flex flex-col justify-between gap-3 rounded-lg border p-4 sm:flex-row sm:items-center"
            style={{
              backgroundColor: "var(--success-bg)",
              borderColor: "var(--success-border)",
            }}
          >
            <div className="min-w-0 space-y-1">
              <p className="text-[13px] font-semibold" style={{ color: "var(--success-fg)" }}>
                Copy your new API key now — it will not be shown again.
              </p>
              <code
                className="block truncate font-mono text-[12px]"
                style={{ color: "var(--text-primary)" }}
              >
                {createdSecret}
              </code>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={async () => {
                  await navigator.clipboard.writeText(createdSecret);
                  setCopiedSecret(true);
                  setTimeout(() => setCopiedSecret(false), 1800);
                }}
              >
                {copiedSecret ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedSecret ? "Copied" : "Copy"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setCreatedSecret(null)}>
                Dismiss
              </Button>
            </div>
          </div>
        )}

        {error && <ErrorState message={error} onRetry={loadAll} />}

        {loading ? (
          <div
            className="overflow-hidden rounded-lg border"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <SkeletonRow columns={3} />
            <SkeletonRow columns={3} />
          </div>
        ) : tab === "keys" ? (
          keys.length === 0 ? (
            <EmptyState
              icon={<KeyRound className="h-4 w-4" />}
              title="No API keys configured"
              description="Issue a scoped bearer token to authenticate CI deployments and API calls."
              action={
                <Button size="sm" variant="primary" onClick={() => setKeyModalOpen(true)}>
                  Create API Key
                </Button>
              }
            />
          ) : (
            <div
              className="overflow-hidden rounded-lg border"
              style={{
                backgroundColor: "var(--bg-elevated)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {keys.map((k) => (
                  <div
                    key={k.id}
                    className="flex flex-col justify-between gap-3 px-4 py-3 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-medium">{k.name}</span>
                        <Badge tone={k.environment === "live" ? "accent" : "neutral"}>
                          {k.environment}
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 font-mono text-[12px]" style={{ color: "var(--text-muted)" }}>
                        <span>{k.prefix}</span>
                        <span>·</span>
                        <span>Last used: {formatRelativeTime(k.last_used_at)}</span>
                      </div>
                    </div>
                    <Button size="sm" variant="danger" onClick={() => handleRevokeKey(k.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                      Revoke
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )
        ) : tab === "webhooks" ? (
          webhooks.length === 0 ? (
            <EmptyState
              icon={<Webhook className="h-4 w-4" />}
              title="No webhook endpoints"
              description="Receive signed HTTP callbacks whenever deployments or urgent cycle issues change state."
              action={
                <Button size="sm" variant="primary" onClick={() => setWhModalOpen(true)}>
                  Add Endpoint
                </Button>
              }
            />
          ) : (
            <div
              className="overflow-hidden rounded-lg border"
              style={{
                backgroundColor: "var(--bg-elevated)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {webhooks.map((wh) => (
                  <div key={wh.id} className="space-y-2.5 px-4 py-3.5">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-mono text-[13px] font-medium">
                            {wh.url}
                          </span>
                          <Badge tone={wh.active ? "success" : "neutral"}>
                            {wh.active ? "Active" : "Paused"}
                          </Badge>
                          {wh.last_status !== null && (
                            <Badge tone={wh.last_status >= 400 ? "danger" : "neutral"} className="font-mono">
                              Last HTTP {wh.last_status}
                            </Badge>
                          )}
                        </div>
                        {wh.description && (
                          <p className="text-[12px]" style={{ color: "var(--text-secondary)" }}>
                            {wh.description}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleWebhookAction(wh, { action: "test" })}
                        >
                          <Send className="h-3 w-3" />
                          Send Test
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleWebhookAction(wh, { active: !wh.active })}
                        >
                          {wh.active ? "Pause" : "Enable"}
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => handleDeleteWebhook(wh.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {wh.events.map((ev) => (
                        <span
                          key={ev}
                          className="rounded border px-1.5 py-0.5 font-mono text-[11px]"
                          style={{
                            borderColor: "var(--border-subtle)",
                            backgroundColor: "var(--bg-subtle)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {ev}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )
        ) : envVars.length === 0 ? (
          <EmptyState
            icon={<Lock className="h-4 w-4" />}
            title="No environment variables"
            description="Store scoped runtime secrets for production, preview, and local development."
            action={
              <Button size="sm" variant="primary" onClick={() => setEnvModalOpen(true)}>
                Add Variable
              </Button>
            }
          />
        ) : (
          <div
            className="overflow-hidden rounded-lg border"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
              {envVars.map((env) => {
                const shown = Boolean(revealedEnvIds[env.id]);
                return (
                  <div
                    key={env.id}
                    className="flex flex-col justify-between gap-3 px-4 py-3 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[13px] font-medium">{env.key}</span>
                        <Badge tone={env.environment === "production" ? "accent" : "neutral"}>
                          {env.environment}
                        </Badge>
                      </div>
                      <div className="font-mono text-[12px]" style={{ color: "var(--text-muted)" }}>
                        {shown ? env.value : "••••••••••••••••••••••••"}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setRevealedEnvIds((prev) => ({ ...prev, [env.id]: !prev[env.id] }))
                        }
                        aria-label={shown ? "Hide value" : "Reveal value"}
                      >
                        {shown ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          await navigator.clipboard.writeText(env.value);
                          toast({ title: `Copied ${env.key}`, variant: "info" });
                        }}
                        aria-label="Copy variable value"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => handleDeleteEnv(env.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Create Key Modal */}
      <Modal
        open={keyModalOpen}
        onClose={() => setKeyModalOpen(false)}
        title="Create Scoped API Key"
        description="Tokens authenticate requests to api.kestrel.dev."
      >
        <form onSubmit={handleCreateKey} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
              Token Label
            </label>
            <Input
              required
              autoFocus
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder="e.g. GitHub Actions Release Bot"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
              Environment
            </label>
            <Select
              className="w-full"
              value={keyEnv}
              onChange={(e) => setKeyEnv(e.target.value as "live" | "test")}
            >
              <option value="live">Live (kest_live_...)</option>
              <option value="test">Test (kest_test_...)</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setKeyModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={creatingKey}>
              Issue Token
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Webhook Modal */}
      <Modal
        open={whModalOpen}
        onClose={() => setWhModalOpen(false)}
        title="Register Webhook Endpoint"
      >
        <form onSubmit={handleCreateWebhook} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
              Endpoint URL
            </label>
            <Input
              required
              autoFocus
              type="url"
              value={whUrl}
              onChange={(e) => setWhUrl(e.target.value)}
              placeholder="https://hooks.acme.dev/kestrel"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
              Description
            </label>
            <Input
              value={whDesc}
              onChange={(e) => setWhDesc(e.target.value)}
              placeholder="Slack release channel notifications"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
              Subscribed Events
            </label>
            <div className="space-y-1.5">
              {AVAILABLE_EVENTS.map((ev) => {
                const checked = whEvents.includes(ev);
                return (
                  <label key={ev} className="flex items-center gap-2 font-mono text-[12px]">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setWhEvents((prev) =>
                          checked ? prev.filter((item) => item !== ev) : [...prev, ev]
                        )
                      }
                    />
                    {ev}
                  </label>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setWhModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={creatingWh}>
              Add Endpoint
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Env Var Modal */}
      <Modal
        open={envModalOpen}
        onClose={() => setEnvModalOpen(false)}
        title="Add Environment Variable"
      >
        <form onSubmit={handleCreateEnv} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
              Key
            </label>
            <Input
              required
              autoFocus
              value={envKey}
              onChange={(e) => setEnvKey(e.target.value)}
              placeholder="STRIPE_WEBHOOK_SECRET"
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
              Value
            </label>
            <Input
              required
              value={envVal}
              onChange={(e) => setEnvVal(e.target.value)}
              placeholder="whsec_..."
            />
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
              Target Environment
            </label>
            <Select
              className="w-full"
              value={envScope}
              onChange={(e) =>
                setEnvScope(e.target.value as "production" | "preview" | "development")
              }
            >
              <option value="production">Production</option>
              <option value="preview">Preview</option>
              <option value="development">Development</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setEnvModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={creatingEnv}>
              Save Variable
            </Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
