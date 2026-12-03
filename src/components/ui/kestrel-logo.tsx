import React from "react";

export function KestrelLogo({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="2"
        y="2"
        width="20"
        height="20"
        rx="5"
        fill="var(--btn-primary-bg)"
      />
      <path
        d="M7.5 7.5L13.5 12L7.5 16.5V7.5Z"
        fill="var(--btn-primary-fg)"
      />
      <path
        d="M13 7.5H16.5L12.25 12L16.5 16.5H13L9.5 12L13 7.5Z"
        fill="var(--accent)"
      />
    </svg>
  );
}
