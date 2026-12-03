"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RotateCcw, Save } from "lucide-react";
import { AppShell } from "@/components/shell/app-shell";
import { useTheme } from "@/components/providers/theme-provider";
import { ThemeSegmentedControl } from "@/components/ui/theme-toggle";
import {
  Button,
  ErrorState,
  Input,
  Modal,
  Select,
  SkeletonRow,
} from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

export default function SettingsPage() {
  const { density, setDensity } = useTheme();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [region, setRegion] = useState("iad1");
  const [retention, setRetention] = useState(30);
  const [strictAudit, setStrictAudit] = useState(true);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const querySettings = useCallback(async () => {
    const res = await fetch("/api/settings");
    if (!res.ok) throw new Error("Failed to load workspace settings");
    return (await res.json()) as {
      settings: {
        name: string;
        slug: string;
        primary_region: string;
        retention_days: number;
        strict_audit: boolean;
      };
    };
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await querySettings();
      setName(data.settings.name);
      setSlug(data.settings.slug);
      setRegion(data.settings.primary_region);
      setRetention(data.settings.retention_days);
      setStrictAudit(Boolean(data.settings.strict_audit));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load settings.");
    } finally {
      setLoading(false);
    }
  }, [querySettings]);

  useEffect(() => {
    let cancelled = false;
    querySettings()
      .then((data) => {
        if (cancelled) return;
        setName(data.settings.name);
        setSlug(data.settings.slug);
        setRegion(data.settings.primary_region);
        setRetention(data.settings.retention_days);
        setStrictAudit(Boolean(data.settings.strict_audit));
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load settings.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [querySettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          slug,
          primary_region: region,
          retention_days: retention,
          strict_audit: strictAudit,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings");
      setName(data.settings.name);
      setSlug(data.settings.slug);
      toast({ title: "Workspace settings saved", variant: "success" });
    } catch (err) {
      toast({
        title: "Save failed",
        description: err instanceof Error ? err.message : "Invalid settings",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
      if (!res.ok) throw new Error("Failed to reset");
      await loadSettings();
      setResetOpen(false);
      toast({ title: "Workspace data restored to default seed", variant: "info" });
    } catch {
      toast({ title: "Reset failed", variant: "error" });
    } finally {
      setResetting(false);
    }
  };

  return (
    <AppShell title="Settings" description="Workspace configuration, appearance, and retention">
      <div className="max-w-3xl space-y-6">
        {error && <ErrorState message={error} onRetry={loadSettings} />}

        {/* Appearance Section */}
        <section
          className="rounded-lg border p-5"
          style={{
            backgroundColor: "var(--bg-elevated)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <h2 className="text-[14px] font-semibold">Appearance & Interface</h2>
          <p className="mt-0.5 text-[12px]" style={{ color: "var(--text-secondary)" }}>
            Theme and density preferences persist across reloads in this browser.
          </p>

          <div className="mt-4 space-y-4 border-t pt-4" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <div className="text-[13px] font-medium">Color Theme</div>
                <div className="text-[12px]" style={{ color: "var(--text-muted)" }}>
                  Choose Light, Dark, or follow your operating system setting.
                </div>
              </div>
              <ThemeSegmentedControl />
            </div>

            <div
              className="flex flex-col justify-between gap-2 border-t pt-4 sm:flex-row sm:items-center"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div>
                <div className="text-[13px] font-medium">Table & List Density</div>
                <div className="text-[12px]" style={{ color: "var(--text-muted)" }}>
                  Compact mode fits more cycle issues and telemetry rows per viewport.
                </div>
              </div>
              <div
                className="inline-flex rounded-lg border p-0.5"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-subtle)",
                }}
              >
                {(["comfortable", "compact"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setDensity(mode)}
                    className="rounded-md px-3 py-1 text-[12px] font-medium capitalize transition-colors"
                    style={{
                      backgroundColor: density === mode ? "var(--bg-elevated)" : "transparent",
                      color: density === mode ? "var(--text-primary)" : "var(--text-muted)",
                      boxShadow: density === mode ? "var(--shadow-sm)" : "none",
                    }}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Workspace Configuration */}
        <section
          className="rounded-lg border p-5"
          style={{
            backgroundColor: "var(--bg-elevated)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <h2 className="text-[14px] font-semibold">Workspace & Infrastructure</h2>
          <p className="mt-0.5 text-[12px]" style={{ color: "var(--text-secondary)" }}>
            Persisted in SQLite and applied across deployments and API telemetry.
          </p>

          {loading ? (
            <div className="mt-4">
              <SkeletonRow columns={2} />
              <SkeletonRow columns={2} />
            </div>
          ) : (
            <form
              onSubmit={handleSave}
              className="mt-4 space-y-4 border-t pt-4"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
                    Workspace Name
                  </label>
                  <Input required value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
                    Workspace Slug
                  </label>
                  <Input
                    required
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    className="font-mono"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
                    Primary Edge Region
                  </label>
                  <Select
                    className="w-full"
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                  >
                    <option value="iad1">iad1 — US East</option>
                    <option value="fra1">fra1 — EU Central</option>
                    <option value="sfo1">sfo1 — US West</option>
                    <option value="hnd1">hnd1 — Asia Pacific</option>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium" style={{ color: "var(--text-secondary)" }}>
                    Log Retention Window
                  </label>
                  <Select
                    className="w-full"
                    value={retention}
                    onChange={(e) => setRetention(Number(e.target.value))}
                  >
                    <option value={7}>7 days</option>
                    <option value={30}>30 days</option>
                    <option value={90}>90 days</option>
                    <option value={365}>365 days</option>
                  </Select>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-[13px]">
                <input
                  type="checkbox"
                  checked={strictAudit}
                  onChange={(e) => setStrictAudit(e.target.checked)}
                />
                <span>Require strict audit logging for token rotations and production promotions</span>
              </label>

              <div className="flex justify-end pt-1">
                <Button type="submit" variant="primary" loading={saving}>
                  <Save className="h-3.5 w-3.5" />
                  Save Changes
                </Button>
              </div>
            </form>
          )}
        </section>

        {/* Reset Data */}
        <section
          className="flex flex-col justify-between gap-4 rounded-lg border p-5 sm:flex-row sm:items-center"
          style={{
            backgroundColor: "var(--bg-elevated)",
            borderColor: "var(--danger-border)",
          }}
        >
          <div>
            <h2 className="text-[14px] font-semibold" style={{ color: "var(--danger-fg)" }}>
              Reset Workspace Data
            </h2>
            <p className="mt-0.5 text-[12px]" style={{ color: "var(--text-secondary)" }}>
              Restore issues, deployments, API keys, webhooks, and request logs to their initial seed state.
            </p>
          </div>
          <Button size="sm" variant="danger" onClick={() => setResetOpen(true)}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Seed Data
          </Button>
        </section>
      </div>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset workspace database?"
        description="All custom issues, deployments, and API keys you created will be replaced by the default seed dataset."
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => setResetOpen(false)}>
            Cancel
          </Button>
          <Button variant="danger" loading={resetting} onClick={handleResetDemo}>
            Confirm Reset
          </Button>
        </div>
      </Modal>
    </AppShell>
  );
}
