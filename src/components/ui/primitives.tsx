"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, ChevronDown, RefreshCw, X } from "lucide-react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "accent";
type ButtonSize = "sm" | "md";

const VARIANT_STYLES: Record<ButtonVariant, React.CSSProperties> = {
  primary: {
    backgroundColor: "var(--btn-primary-bg)",
    color: "var(--btn-primary-fg)",
    borderColor: "transparent",
  },
  accent: {
    backgroundColor: "var(--accent)",
    color: "#ffffff",
    borderColor: "transparent",
  },
  secondary: {
    backgroundColor: "var(--bg-elevated)",
    color: "var(--text-primary)",
    borderColor: "var(--border-subtle)",
    boxShadow: "var(--shadow-sm)",
  },
  ghost: {
    backgroundColor: "transparent",
    color: "var(--text-secondary)",
    borderColor: "transparent",
  },
  danger: {
    backgroundColor: "var(--danger-bg)",
    color: "var(--danger-fg)",
    borderColor: "var(--danger-border)",
  },
};

const HOVER_CLASS: Record<ButtonVariant, string> = {
  primary: "hover:opacity-90",
  accent: "hover:opacity-90",
  secondary: "hover:bg-[var(--bg-hover)] hover:border-[var(--border-strong)]",
  ghost: "hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]",
  danger: "hover:opacity-90",
};

function getButtonClass(variant: ButtonVariant, size: ButtonSize, className: string) {
  const sizeClass = size === "sm" ? "h-7 px-2.5 text-[12px]" : "h-8 px-3 text-[13px]";
  return `inline-flex items-center justify-center gap-1.5 rounded-md border font-medium whitespace-nowrap transition-all duration-150 disabled:pointer-events-none disabled:opacity-50 ${sizeClass} ${HOVER_CLASS[variant]} ${className}`;
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  disabled,
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      className={getButtonClass(variant, size, className)}
      style={VARIANT_STYLES[variant]}
      {...props}
    >
      {loading && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}

export function LinkButton({
  href,
  variant = "secondary",
  size = "md",
  className = "",
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={getButtonClass(variant, size, className)}
      style={VARIANT_STYLES[variant]}
    >
      {children}
    </Link>
  );
}

type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info" | "accent";

export function Badge({
  tone = "neutral",
  children,
  className = "",
}: {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}) {
  const styles: Record<BadgeTone, React.CSSProperties> = {
    neutral: {
      backgroundColor: "var(--bg-hover)",
      color: "var(--text-secondary)",
      borderColor: "var(--border-subtle)",
    },
    success: {
      backgroundColor: "var(--success-bg)",
      color: "var(--success-fg)",
      borderColor: "var(--success-border)",
    },
    warning: {
      backgroundColor: "var(--warning-bg)",
      color: "var(--warning-fg)",
      borderColor: "var(--warning-border)",
    },
    danger: {
      backgroundColor: "var(--danger-bg)",
      color: "var(--danger-fg)",
      borderColor: "var(--danger-border)",
    },
    info: {
      backgroundColor: "var(--info-bg)",
      color: "var(--info-fg)",
      borderColor: "var(--info-border)",
    },
    accent: {
      backgroundColor: "var(--accent-soft)",
      color: "var(--accent)",
      borderColor: "transparent",
    },
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-none ${className}`}
      style={styles[tone]}
    >
      {children}
    </span>
  );
}

export function Input({
  className = "",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`h-8 w-full rounded-md border px-2.5 text-[13px] transition-colors placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none ${className}`}
      style={{
        backgroundColor: "var(--bg-canvas)",
        borderColor: "var(--border-subtle)",
        color: "var(--text-primary)",
      }}
      {...props}
    />
  );
}

export function Textarea({
  className = "",
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`w-full rounded-md border px-2.5 py-2 text-[13px] transition-colors placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none ${className}`}
      style={{
        backgroundColor: "var(--bg-canvas)",
        borderColor: "var(--border-subtle)",
        color: "var(--text-primary)",
      }}
      {...props}
    />
  );
}

export function Select({
  className = "",
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative inline-flex items-center">
      <select
        className={`kestrel-select h-8 appearance-none rounded-md border pl-2.5 pr-7 text-[13px] whitespace-nowrap transition-colors focus:border-[var(--accent)] focus:outline-none ${className}`}
        style={{
          backgroundColor: "var(--bg-canvas)",
          borderColor: "var(--border-subtle)",
          color: "var(--text-primary)",
        }}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2 h-3.5 w-3.5"
        style={{ color: "var(--text-muted)" }}
      />
    </div>
  );
}

export function SkeletonRow({ columns = 4 }: { columns?: number }) {
  return (
    <div
      className="flex items-center justify-between gap-4 border-b px-4 py-3"
      style={{ borderColor: "var(--border-subtle)" }}
    >
      <div className="flex items-center gap-3 flex-1">
        <div className="skeleton-shimmer h-3.5 w-16 rounded" />
        <div className="skeleton-shimmer h-3.5 w-52 max-w-[60%] rounded" />
      </div>
      <div className="hidden sm:flex items-center gap-3">
        {Array.from({ length: Math.max(1, columns - 1) }).map((_, i) => (
          <div key={i} className="skeleton-shimmer h-4 w-16 rounded-full" />
        ))}
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      className="flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-12 text-center"
      style={{
        borderColor: "var(--border-strong)",
        backgroundColor: "var(--bg-subtle)",
      }}
    >
      <div
        className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg border"
        style={{
          backgroundColor: "var(--bg-elevated)",
          borderColor: "var(--border-subtle)",
          color: "var(--text-muted)",
        }}
      >
        {icon}
      </div>
      <h3 className="text-[14px] font-medium" style={{ color: "var(--text-primary)" }}>
        {title}
      </h3>
      <p
        className="mt-1 max-w-sm text-[13px] leading-relaxed"
        style={{ color: "var(--text-secondary)" }}
      >
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start justify-between gap-3 rounded-lg border p-4 sm:flex-row sm:items-center"
      style={{
        backgroundColor: "var(--danger-bg)",
        borderColor: "var(--danger-border)",
      }}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--danger-fg)" }} />
        <div>
          <p className="text-[13px] font-medium" style={{ color: "var(--danger-fg)" }}>
            {title}
          </p>
          <p className="mt-0.5 text-[12px]" style={{ color: "var(--text-secondary)" }}>
            {message}
          </p>
        </div>
      </div>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          <RefreshCw className="h-3 w-3" />
          Retry
        </Button>
      )}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/45 p-4 pt-16 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${maxWidth} rounded-xl border p-5 transition-all`}
        style={{
          backgroundColor: "var(--bg-elevated)",
          borderColor: "var(--border-strong)",
          boxShadow: "var(--shadow-lg)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight" style={{ color: "var(--text-primary)" }}>
              {title}
            </h2>
            {description && (
              <p className="mt-0.5 text-[12px]" style={{ color: "var(--text-secondary)" }}>
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 transition-colors hover:bg-[var(--bg-hover)]"
            style={{ color: "var(--text-muted)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  width = "max-w-xl",
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[1px]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className={`flex h-full w-full ${width} flex-col border-l`}
        style={{
          backgroundColor: "var(--bg-elevated)",
          borderColor: "var(--border-subtle)",
          boxShadow: "var(--shadow-lg)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-start justify-between gap-3 border-b px-5 py-4"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <div className="min-w-0 flex-1">
            {subtitle && (
              <div className="mb-1 text-[12px]" style={{ color: "var(--text-muted)" }}>
                {subtitle}
              </div>
            )}
            <div className="text-[15px] font-semibold tracking-tight" style={{ color: "var(--text-primary)" }}>
              {title}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="rounded-md p-1 transition-colors hover:bg-[var(--bg-hover)]"
            style={{ color: "var(--text-muted)" }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}
