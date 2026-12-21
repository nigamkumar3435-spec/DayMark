# Daymark

A minimal, fast, offline-first daily command center for tasks, quick notes, habit tracking, and 60-second evening reviews — built with Next.js (App Router, TypeScript), Tailwind CSS v4, and SQLite (`node:sqlite`).

**Live demo:** [https://daymark-app.embarko.app](https://daymark-app.embarko.app)

---

## Highlights

- **Top 3 Focus Guardrail (`/today`):** Highlight up to `dailyTaskLimit` (default `3`) must-do tasks with a gentle guardrail warning, optimistic completion check-offs, animated progress ring, and subtle celebration bursts.
- **One-Click Carry Forward:** Pull unfinished tasks from yesterday into today or push unfinished tasks straight to tomorrow (with undo toast).
- **Keyboard-First Quick Capture (`Ctrl/⌘ + K`):** Save tasks or brain-dump notes/links/ideas from any screen without losing focus; mobile adds a floating `+` capture button.
- **Inbox (`/inbox`):** Store `note`, `link` (auto-detected URLs, sanitized `http:`/`https:` only), and `idea` items with keyword search, filters, archive/restore, and one-click atomic **Move to Today**.
- **Timezone-Safe Habit Streaks (`/habits`):** Server-side current/best streak calculations anchored in the user's configured IANA timezone, with interactive 7-day and 30-day completion dot grids.
- **History & Mood Trend (`/history`):** 30-day KPI summary, interactive activity calendar, SVG mood trend chart, day inspector, and past evening reviews.
- **Settings (`/settings`):** Display name, IANA timezone selector (with browser auto-detect), configurable daily top-priority limit (`1–10`), Light/Dark/System theme toggle, password change, JSON backup export, and sign-out.
- **Offline-First Android PWA:** Installable Web App Manifest with maskable icons and app shortcuts, runtime caching service worker (`public/sw.js`), styled `/offline` fallback, and an IndexedDB store + FIFO mutation outbox queue that auto-syncs on reconnect.
- **Built-In Auth & Isolation:** Email/password auth (`crypto.scryptSync` + SHA-256 hashed HTTP-only DB session cookies) plus optional Google OAuth 2.0 + PKCE (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APP_URL`). Every query and mutation is scoped strictly by `userId`.

## Local Setup

Requires **Node.js >= 22.13.0** (uses built-in `node:sqlite`).

```bash
npm install
cp .env.example .env.local   # optional; defaults to local SQLite in ./data/daymark.db
npm run seed                 # seeds demo account: demo@daymark.app / DaymarkDemo123!
npm run dev                  # starts on http://localhost:3000
```

## Scripts

- `npm run dev` — Start Next.js dev server (`--webpack`)
- `npm run build` — Production build (`--webpack`)
- `npm run start` — Start production server (reads `PORT`, binds `0.0.0.0`)
- `npm run typecheck` — TypeScript check (`tsc --noEmit`)
- `npm test` — Run unit and SQLite isolation tests (`tsx --test src/tests/*.test.ts`)
- `npm run seed` — Seed the idempotent demo workspace

## Environment Variables

See [`.env.example`](.env.example):

- `DATA_DIR` — Persistent directory for SQLite (`<DATA_DIR>/daymark.db`), used automatically on Embarko
- `DATABASE_PATH` — Optional explicit SQLite file path (overrides `DATA_DIR`)
- `APP_URL` — Public base URL for Google OAuth callbacks
- `FORCE_SECURE_COOKIE` — Optional (`true` behind non-standard HTTPS proxies)
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — Optional Google OAuth 2.0 sign-in

## Launch Reel

The `#DeployWithEmbarko` vertical showcase reel project lives in [`videos/daymark-reel/`](videos/daymark-reel/), with the final rendered video at [`videos/daymark-reel/renders/daymark-embarko-reel.mp4`](videos/daymark-reel/renders/daymark-embarko-reel.mp4).
