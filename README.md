# Kestrel

**Kestrel** is a full-stack developer release, cycle issue tracking, and edge observability control plane built with Next.js App Router, TypeScript, Tailwind CSS v4, and SQLite (`node:sqlite`).

Designed with inspiration from Linear, Vercel, Stripe, and Notion, it pairs a calm, high-contrast interface with real persistent backend workflows across Light Mode and Dark Mode.

---

## Key Capabilities

- **Product & Workspace Surfaces**
  - **Product Landing (`/`)** — Live `/api/health` operational telemetry pill, interactive workspace preview tabs (`Deployments`, `Cycle 24`, `Edge Traces`), architecture overview, and copyable SDK snippets (`TypeScript`, `cURL`, `Go`).
  - **Workspace Overview (`/workspace`)** — Hairline KPI strip (`Active Cycle Issues`, `Production Release`, `Edge p95 Latency`, `5xx Error Rate`) and quick-action feeds for active cycle work and recent deployments.
  - **Issues & Cycle Board (`/issues`)** — Filterable list and 4-column board views (`Todo`, `In Progress`, `In Review`, `Done`), inline status updates with optimistic rollback, `C` keyboard shortcut to create issues, and a slide-over editor drawer with persistent threaded comments.
  - **Edge Deployments (`/deployments`)** — Trigger preview or production builds that progress asynchronously from `building` to `ready`, inspect monospace build logs, promote previews to production, and perform instant rollbacks.
  - **Observability (`/observability`)** — Sampled `p50` / `p95` latency metrics, interactive latency bar distribution, status class (`2xx` / `4xx` / `5xx`) and HTTP method filters, live test trace generation, and a trace inspector drawer with cURL export.
  - **Developers (`/developers`)** — Issue scoped API tokens (`kest_live_...` / `kest_test_...`) with one-time secret reveal, register and test webhook endpoints, and manage masked runtime environment variables (`production`, `preview`, `development`).
  - **Settings (`/settings`)** — Configure workspace name, slug, primary edge region, log retention window, strict audit logging, Light/Dark/System theme mode, table density (`Comfortable` / `Compact`), and atomic database seed reset.

- **Global UX & Theme System**
  - **Zero-flash Light & Dark Mode** — Pre-hydration inline script in `src/app/layout.tsx` applies `data-theme` and `.dark` before first paint, synced across tabs via `localStorage` and `prefers-color-scheme`.
  - **Command Palette (`Ctrl+K` / `⌘K`)** — Live search across issues and deployments, page navigation, and instant theme switching.
  - **Resilient UI States** — Skeleton row loaders, actionable empty states, inline retry error banners, and non-intrusive toast notifications.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js `16.4.6` (App Router, Turbopack) |
| Language | TypeScript `^5`, React `19.3.1` |
| Styling | Tailwind CSS `4.3.5` (`@tailwindcss/postcss`), custom CSS variables |
| Icons & Fonts | `lucide-react`, `Geist` & `Geist Mono` (`next/font/google`) |
| Database | Built-in Node SQLite (`node:sqlite` `DatabaseSync`, WAL mode) |
| Linting | ESLint `^10` (`eslint-config-next`) |

---

## Getting Started

### Prerequisites

- **Node.js `>= 22.5`** (tested on **Node.js `v24.14.1`**) — required for built-in `node:sqlite` support without native C++ build dependencies.
- **npm** (tested on `v11.11.0`).

### Installation & Local Development

```bash
# Install dependencies
npm install

# Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

On first boot, Kestrel automatically creates `data/kestrel.db` (ignored by Git), initializes all tables with WAL mode and foreign keys enabled, and seeds realistic engineering data.

### Production Build & Scripts

```bash
# Lint codebase
npm run lint

# Build production bundle
npm run build

# Start production server
npm run start
```

---

## Project Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── deployments/          # GET/POST deployments, PATCH promote/rollback
│   │   ├── developers/
│   │   │   ├── env/              # GET/POST/DELETE environment variables
│   │   │   ├── keys/             # GET/POST/DELETE scoped API keys
│   │   │   └── webhooks/         # GET/POST/PATCH/DELETE webhooks + test pings
│   │   ├── health/               # Live workspace & telemetry summary
│   │   ├── issues/               # CRUD issues + nested comments endpoint
│   │   ├── logs/                 # Query request logs/metrics & record test traces
│   │   ├── search/               # Cross-entity search for Ctrl+K palette
│   │   └── settings/             # GET/PATCH settings & POST atomic DB reset
│   ├── deployments/page.tsx      # Edge releases & build log inspector
│   ├── developers/page.tsx       # API keys, webhooks, environment variables
│   ├── issues/page.tsx           # List/board issue tracker & detail drawer
│   ├── observability/page.tsx    # Latency chart & request trace inspector
│   ├── settings/page.tsx         # Appearance, workspace config & reset
│   ├── workspace/page.tsx        # Workspace overview dashboard
│   ├── globals.css               # Semantic light/dark CSS tokens & utilities
│   ├── layout.tsx                # Fonts, zero-flash theme script, providers
│   └── page.tsx                  # Product landing page
├── components/
│   ├── providers/
│   │   └── theme-provider.tsx    # Theme & density state (localStorage + system)
│   ├── shell/
│   │   ├── app-shell.tsx         # Responsive sidebar, header & mobile drawer
│   │   └── command-palette.tsx   # Ctrl+K / Cmd+K quick navigation & search
│   └── ui/
│       ├── kestrel-logo.tsx      # Geometric brand mark
│       ├── primitives.tsx        # Button, LinkButton, Badge, Modal, Drawer, etc.
│       ├── theme-toggle.tsx      # Compact toggle & Light/Dark/System control
│       └── toast.tsx             # Toast notification provider
└── lib/
    ├── db.ts                     # SQLite schema, seeding, atomic reset, build runner
    ├── format.ts                 # Relative time, clock & duration formatting
    └── types.ts                  # Shared TypeScript domain interfaces
```

---

## API Reference

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| `/api/health` | `GET` | Workspace status, active issue counts, current prod release, p95 latency |
| `/api/search` | `GET` | Query `?q=` across issues and deployments |
| `/api/issues` | `GET`, `POST` | Filter issues (`status`, `priority`, `q`) or create a new `KES-*` issue |
| `/api/issues/[id]` | `GET`, `PATCH`, `DELETE` | Fetch issue + comments, update fields, or delete issue |
| `/api/issues/[id]/comments` | `POST` | Append a comment to an issue thread |
| `/api/deployments` | `GET`, `POST` | List deployments or queue a new build |
| `/api/deployments/[id]` | `PATCH` | Promote a preview (`action: "promote"`) or restore prod (`action: "rollback"`) |
| `/api/logs` | `GET`, `POST` | Filter request traces (`statusClass`, `method`, `q`) or record a test trace |
| `/api/developers/keys` | `GET`, `POST` | List tokens or issue a new `kest_live_` / `kest_test_` key |
| `/api/developers/keys/[id]` | `DELETE` | Revoke an API key |
| `/api/developers/webhooks` | `GET`, `POST` | List or register webhook endpoints |
| `/api/developers/webhooks/[id]` | `PATCH`, `DELETE` | Toggle active state, send test delivery (`action: "test"`), or delete |
| `/api/developers/env` | `GET`, `POST` | List or create scoped environment variables |
| `/api/developers/env/[id]` | `DELETE` | Remove an environment variable |
| `/api/settings` | `GET`, `PATCH`, `POST` | Read/update workspace settings or reset seed data (`action: "reset"`) |

---

## Keyboard Shortcuts

- `Ctrl + K` / `⌘ + K` — Open global command palette from anywhere in the workspace
- `C` — Open the **New Issue** modal while on `/issues`
- `Esc` — Close open modals, drawers, or the command palette
