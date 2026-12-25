# ☀️ Daymark

### Your Minimal Daily Command Center

A minimal, fast, offline-first daily command center for tasks, quick notes, habit tracking, and 60-second evening reviews.

Built with **Next.js, TypeScript, Tailwind CSS v4, and SQLite**, Daymark helps you stay focused, build consistent habits, and reflect on your progress — without unnecessary complexity.

<p align="center">
  <a href="https://daymark-app.embarko.app/"><strong>🚀 Live Demo</strong></a>
</p>

---

## ✨ Key Features

### 🎯 Daily Focus — `/today`
- **Top 3 Focus Guardrail:** Highlight up to 3 must-do tasks by default.
- Animated progress ring with optimistic task completion.
- Gentle warnings when you exceed your daily task limit.
- Subtle celebration animations when tasks are completed.
- Carry unfinished tasks forward from yesterday or move them to tomorrow.

### ⚡ Quick Capture
- Keyboard shortcut: `Ctrl/⌘ + K`.
- Capture tasks, notes, links, and ideas from anywhere.
- Floating capture button for mobile devices.
- Quickly save thoughts without interrupting your workflow.

### 📥 Smart Inbox — `/inbox`
- Organize notes, links, and ideas in one place.
- Automatically detect and sanitize HTTP/HTTPS URLs.
- Search, filter, archive, and restore inbox items.
- Move items to today's task list with one click.

### 🔥 Habit Tracking — `/habits`
- Timezone-safe habit streak calculations.
- Track current and best streaks.
- Interactive 7-day and 30-day completion grids.
- Uses your configured IANA timezone for accurate daily tracking.

### 📊 History & Mood Trends — `/history`
- 30-day activity and KPI summary.
- Interactive activity calendar.
- SVG-based mood trend visualization.
- Inspect individual days and revisit evening reviews.

### ⚙️ Personalization — `/settings`
- Customize your display name.
- Configure your timezone with browser auto-detection.
- Set your daily priority limit from 1–10.
- Switch between Light, Dark, and System themes.
- Change your password.
- Export your data as a JSON backup.
- Securely sign out.

### 📱 Offline-First Android PWA
- Installable Progressive Web App.
- App manifest with maskable icons and shortcuts.
- Runtime caching through a service worker.
- Custom offline fallback page.
- IndexedDB storage with a FIFO mutation outbox.
- Automatically synchronizes queued changes when connectivity returns.

### 🔐 Authentication & Data Isolation
- Email/password authentication.
- Password hashing using `crypto.scryptSync` and SHA-256.
- HTTP-only database session cookies.
- Optional Google OAuth 2.0 with PKCE.
- Strict user-level data isolation: every query and mutation is scoped by `userId`.

---

## 🛠️ Tech Stack

| Category | Technology |
|---|---|
| Framework | Next.js (App Router) |
| Frontend | React, TypeScript |
| Styling | Tailwind CSS v4 |
| Database | SQLite (`node:sqlite`) |
| Authentication | Custom authentication, Google OAuth 2.0 |
| Password Security | `crypto.scryptSync`, SHA-256 |
| Offline Storage | IndexedDB |
| PWA | Web App Manifest, Service Worker |
| Testing | `tsx`, Node.js Test Runner |
| Runtime | Node.js ≥ 22.13.0 |
| Deployment | Embarko |

---

## 🏗️ Application Overview

Daymark is organized around a simple daily workflow:

```mermaid
flowchart TD
    A[Daymark] --> B[Today]
    A --> C[Inbox]
    A --> D[Habits]
    A --> E[History]
    A --> F[Settings]

    B --> G[Daily Tasks]
    B --> H[Carry Forward]
    C --> I[Notes, Links, Ideas]
    D --> J[Habit Streaks]
    E --> K[Mood and Activity Trends]
    F --> L[Preferences and Backup]

    G --> M[(SQLite Database)]
    I --> M
    J --> M
    K --> M
    L --> M
```

---

## 🚀 Getting Started

### Prerequisites

Make sure you have the following installed:

- **Node.js ≥ 22.13.0**
- npm
- Git

Daymark uses the built-in `node:sqlite` module, so no separate database installation is required.

### 1. Clone the Repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd daymark
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create your local environment file:

```bash
cp .env.example .env.local
```

By default, Daymark uses a local SQLite database at:

```text
./data/daymark.db
```

### 4. Seed the Demo Workspace

```bash
npm run seed
```

Demo credentials:

| Field | Value |
|---|---|
| Email | `demo@daymark.app` |
| Password | `DaymarkDemo123!` |

### 5. Start the Development Server

```bash
npm run dev
```

Open your browser:

```text
http://localhost:3000
```

---

## 📜 Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server using Webpack |
| `npm run build` | Create a production build |
| `npm run start` | Start the production server |
| `npm run typecheck` | Run TypeScript checks |
| `npm test` | Run unit and SQLite isolation tests |
| `npm run seed` | Seed the demo workspace |

---

## 🔑 Environment Variables

Configure the following variables in `.env.local` when required.

| Variable | Description |
|---|---|
| `DATA_DIR` | Persistent SQLite data directory |
| `DATABASE_PATH` | Explicit SQLite database path; overrides `DATA_DIR` |
| `APP_URL` | Public application URL for Google OAuth callbacks |
| `FORCE_SECURE_COOKIE` | Force secure cookies behind non-standard HTTPS proxies |
| `GOOGLE_CLIENT_ID` | Optional Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Optional Google OAuth client secret |

See [`.env.example`](.env.example) for the configuration template.

---

## 🧪 Testing

Run the test suite:

```bash
npm test
```

The tests include:
- Unit tests.
- SQLite database isolation tests.
- User-level data isolation validation.

Run TypeScript checks separately:

```bash
npm run typecheck
```

---

## 📱 Install as an Android App

Daymark supports installation as a Progressive Web App.

1. Open the [Daymark Live Demo](https://daymark-app.embarko.app/).
2. Open your browser's menu.
3. Select **Install App** or **Add to Home Screen**.
4. Launch Daymark directly from your home screen.

Offline functionality uses service-worker caching and an IndexedDB mutation queue. Changes made offline are designed to synchronize when the connection returns.

---

## 🎬 Launch Reel

The `#DeployWithEmbarko` vertical showcase reel project is available in:

```text
videos/
└── daymark-reel/
    └── renders/
        └── daymark-embarko-reel.mp4
```

**Final rendered video:**

[`daymark-embarko-reel.mp4`](videos/daymark-reel/renders/daymark-embarko-reel.mp4)

---

## 🔒 Privacy & Data Isolation

Daymark is designed around individual workspaces.

- Database queries and mutations are scoped by the authenticated user's `userId`.
- Session cookies are HTTP-only.
- Passwords are hashed before storage.
- Offline mutations are queued locally for synchronization.
- JSON backup export allows users to retain a copy of their data.

---

## 🌐 Live Application

<p align="center">
  <a href="https://daymark-app.embarko.app/"><strong>☀️ Open Daymark</strong></a>
</p>

---

<p align="center">
  <strong>Focus on today. Build better habits. Make progress visible.</strong>
  <br/>
  <sub>Daymark — A little more intentional, every day.</sub>
</p>
