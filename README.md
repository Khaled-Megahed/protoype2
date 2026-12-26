# SIMULAR (`سيميولار`) — Interactive CS Learning Platform

An Arabic-first (RTL) and English (LTR) interactive Computer Science learning platform built with **React 19**, **Vite 8**, **Monaco Editor**, **Motion**, and **Pyodide** (with optional server-side Linux container execution & Judge services).

## Key Features

- **Dual-Theme Design System:** **Warm Parchment & Deep Nile** (Light default) and **Warm Obsidian & Burnished Brass** (Dark toggle), featuring the **Simo Owl** mascot, branded dual-engine scrollbars, and bidi-isolated technical typography.
- **6 Official Curriculum Tracks (62 Interactive Lessons):** Data Structures Intro, Stack (LIFO), Queue (FIFO), Algorithms Intro, Linear Search, and Binary Search — each with live memory visualizers, synced Python code, and predict-before-reveal prompts.
- **Standalone CPU Scheduling Lab:** Interactive `FCFS` and `Round Robin` Gantt chart simulator, explicitly separated from the official 62-lesson curriculum total.
- **SIMULAR Arena (12 Original Problems):** Curated problem bank with licensing metadata, Monaco editor, public sample execution, private hidden-test Judge architecture, Weighted Arena Score, rankings, and submission history.
- **Free Space & Python IDE:** Unified Visual Lab (`Stack`, `Queue`, `Linear Search`, `Binary Search`, `CPU`, comparisons) and Monaco-based Python IDE with terminal output, `stdin` support, and Pyodide local fallback / container runtime client.
- **Practice, Progress, Profile & Certificates:** Guided/exam practice drills with misconception remediation, centralized Learner Profile (with Account/Session actions & editing), achievement catalog, and Ed25519 verifiable certificates (`DEVELOPMENT PREVIEW` watermarked locally).
- **Simo AI Tutor:** Context-aware Socratic assistant routed through the server-side `/api/simo-gemini` proxy.
- **Authentication & Optional Non-Production Demo Mode:** Supabase Auth BFF (`HttpOnly` opaque `simular_sid` cookies; zero JWTs in browser storage) enabled by default (`AUTH_ENABLED=true`), plus an isolated temporary Demo Account (`simular_demo_sid`) strictly blocked in production.

## Requirements & Setup

- **Node.js** (LTS with npm)
- **Python 3** (used by local Arena reference-solution unit tests)

```bash
npm install
npm run dev
```

## Scripts

```bash
npm test              # Unit & integration test suites (node:test)
npm run test:exec     # Execution service tests
npm run test:judge    # Judge service tests
npm run lint          # oxlint static analysis
npm run build         # Production Vite build (includes Pyodide sync)
npm run check:bundle  # Entry budget (<= 465 kB raw / <= 150 kB gzip), lazy boundaries & secret scan
```

## Environment Variables

Configure server-side variables in your deployment environment or `.env.local` (never commit `.env*` files):

| Variable | Purpose | Notes |
|---|---|---|
| `AUTH_ENABLED` | Enable real Supabase Auth BFF | Defaults to `true`. `false` is dev-only and rejected in production. |
| `SUPABASE_URL` | Supabase project URL | Server-only. Without Supabase vars in dev, BFF uses `local-dev-mock` (blocked in production). |
| `SUPABASE_ANON_KEY` | Supabase public anon key | Server-only BFF client configuration. |
| `SESSION_ENCRYPTION_KEY` | Encrypts BFF session payloads | Required in production when `AUTH_ENABLED=true`. |
| `GEMINI_API_KEY` | Server key for `/api/simo-gemini` | Never expose secret keys via `VITE_*`. |
| `ENABLE_DEMO_ACCOUNT` | Toggle temporary Demo Account API | Defaults `true` in dev, `false` in production; in production requires `DEMO_SESSION_SECRET` (or `SESSION_ENCRYPTION_KEY`). |
| `VITE_ENABLE_DEMO_ACCOUNT` | Toggle temporary Demo Account UI | Build-time flag; defaults `true` in dev, `false` in production builds unless explicitly set `true`. |
| `DEMO_SESSION_SECRET` | Server-only HMAC secret for stateless demo cookies | Required in production when `ENABLE_DEMO_ACCOUNT=true` (falls back to `SESSION_ENCRYPTION_KEY` if >= 16 chars). |
| `EXECUTION_SERVICE_URL` | Optional remote container IDE runtime | Falls back to local Pyodide when absent in dev. |
| `JUDGE_SERVICE_URL` | Optional remote Arena Judge service | Fails closed safely in production when absent. |
| `CERT_SIGNING_PRIVATE_KEY_PEM` | Optional Ed25519 private key PEM for certificates | Server-only; required in production with public key & key ID. |
| `CERT_SIGNING_PUBLIC_KEY_PEM` | Optional Ed25519 public key PEM for certificates | Server-only verification counterpart for active signing key. |
| `CERT_SIGNING_KEY_ID` | Active certificate signing key identifier | Server-only; non-`dev-` ID required in production. |
| `CERT_VERIFY_PUBLIC_KEYS_JSON` | Optional JSON map of rotated public keys | Server-only; verifies previously issued certificates after rotation. |

## Database Migrations & Optional Services

- **Supabase SQL migrations:** For a fresh Supabase database, apply `supabase/migrations/0001..0005*.sql` in numerical order (`0004_guest_sessions_ephemeral.sql` is optional cloud guest storage).
- **Pyodide runtime assets:** `public/pyodide/` is intentionally ignored in Git and synced automatically from `node_modules/pyodide` by `scripts/sync-pyodide.mjs` during `npm install`, `npm run dev`, and `npm run build` (copied into `dist/pyodide/`).
- **Standalone execution & judge services:** `execution-service/` and `judge-service/` are optional Node.js + Docker microservices for remote sandboxed Python execution and authoritative Arena judging.
- **Vercel Hobby deployment (`10` functions):** API entrypoints under `api/` are consolidated to **10** Serverless Functions (`<= 12` Hobby limit) with modular handlers in `server/http/` and explicit rewrites in `vercel.json` for `/api/simo-gemini/status`, `/api/workspaces/:workspaceId`, and retired `/api/guest/:path*`.

## Known Limitations

- Local development without `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SESSION_ENCRYPTION_KEY` runs against the in-memory `local-dev-mock` auth simulator (strictly blocked in production).
- Temporary Demo Account sessions do not sync to `/api/learning/state` (`401`) and do not earn official Tier 3 ranking scores or certificates.
- No TypeScript compiler config is present; static checks use `oxlint` and `node:test`.
