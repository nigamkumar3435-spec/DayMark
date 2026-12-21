"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import { safeRedirectPath } from "@/lib/urls";

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

const ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Google sign-in is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local, or sign in with email.",
  google_cancelled: "Google sign-in was cancelled. Please try again.",
  google_state: "Sign-in session expired. Please try again.",
  google_failed: "Google sign-in could not be completed. Please try again.",
};

export function AuthCard({
  defaultMode = "login",
  googleEnabled = false,
  nextPath = "/today",
  initialErrorCode,
  compact = false,
}: {
  defaultMode?: "login" | "register";
  googleEnabled?: boolean;
  nextPath?: string;
  initialErrorCode?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">(defaultMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    initialErrorCode ? (ERROR_MESSAGES[initialErrorCode] ?? null) : null
  );

  const safeNext = safeRedirectPath(nextPath, "/today");

  function getBrowserTimezone(): string {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
      return "UTC";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === "register" && !name.trim()) {
      setError("Please enter your name.");
      return;
    }
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    if (mode === "register" && password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);
    try {
      const endpoint =
        mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload =
        mode === "register"
          ? { name: name.trim(), email: email.trim(), password, timezone: getBrowserTimezone() }
          : { email: email.trim(), password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Authentication failed.");
        return;
      }

      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemo() {
    setError(null);
    setDemoLoading(true);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timezone: getBrowserTimezone() }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Could not start demo session.");
        return;
      }
      router.push("/today");
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setDemoLoading(false);
    }
  }

  function handleGoogleClick() {
    if (!googleEnabled) {
      setError(ERROR_MESSAGES.google_not_configured ?? null);
      return;
    }
    const tz = encodeURIComponent(getBrowserTimezone());
    const next = encodeURIComponent(safeNext);
    window.location.href = `/api/auth/google?next=${next}&tz=${tz}`;
  }

  return (
    <div
      className={`dm-card rounded-2xl ${
        compact ? "p-5 sm:p-6" : "p-6 sm:p-7"
      }`}
    >
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-ink">
            {mode === "register" ? "Create your account" : "Welcome back"}
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            {mode === "register"
              ? "Start planning today in under 30 seconds."
              : "Sign in to open your daily dashboard."}
          </p>
        </div>
      </div>

      {/* Mode toggle */}
      <div className="mb-4 grid grid-cols-2 rounded-xl bg-surface-muted p-1">
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setError(null);
          }}
          className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
            mode === "login"
              ? "bg-surface text-ink shadow-xs"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          Sign in
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("register");
            setError(null);
          }}
          className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
            mode === "register"
              ? "bg-surface text-ink shadow-xs"
              : "text-ink-muted hover:text-ink"
          }`}
        >
          Create account
        </button>
      </div>

      {/* Google sign-in */}
      <button
        type="button"
        onClick={handleGoogleClick}
        className={`flex w-full items-center justify-center gap-2.5 rounded-xl border border-border-subtle bg-surface px-4 py-2.5 text-sm font-medium transition-colors ${
          googleEnabled
            ? "text-ink hover:bg-surface-muted"
            : "text-ink-muted hover:bg-surface-muted"
        }`}
      >
        <GoogleIcon />
        <span>Continue with Google</span>
        {!googleEnabled ? (
          <span className="ml-auto rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-ink-subtle">
            Env required
          </span>
        ) : null}
      </button>

      <div className="my-4 flex items-center gap-3">
        <div className="h-px flex-1 bg-border-subtle" />
        <span className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
          or email
        </span>
        <div className="h-px flex-1 bg-border-subtle" />
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3" noValidate>
        {mode === "register" ? (
          <div>
            <label
              htmlFor="auth-name"
              className="mb-1 block text-xs font-medium text-ink-muted"
            >
              Name
            </label>
            <input
              id="auth-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alex Rivera"
              className="w-full rounded-xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-accent focus:outline-none"
            />
          </div>
        ) : null}

        <div>
          <label
            htmlFor="auth-email"
            className="mb-1 block text-xs font-medium text-ink-muted"
          >
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-accent focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="auth-password"
            className="mb-1 block text-xs font-medium text-ink-muted"
          >
            Password
          </label>
          <input
            id="auth-password"
            type="password"
            autoComplete={
              mode === "register" ? "new-password" : "current-password"
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              mode === "register" ? "At least 8 characters" : "••••••••"
            }
            className="w-full rounded-xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle transition-colors focus:border-accent focus:outline-none"
          />
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50/80 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
          >
            {error}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={loading || demoLoading}
          className="dm-accent-btn flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              <span>
                {mode === "register" ? "Start Today" : "Sign in to Daymark"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-4 border-t border-border-subtle pt-4">
        <button
          type="button"
          onClick={() => void handleDemo()}
          disabled={demoLoading || loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface-muted/60 px-4 py-2.5 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink disabled:opacity-60"
        >
          {demoLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5 text-accent" />
          )}
          Explore seeded demo workspace
        </button>
      </div>

      {!compact ? (
        <p className="mt-4 text-center text-xs text-ink-subtle">
          <Link href="/" className="hover:text-ink">
            ← Back to overview
          </Link>
        </p>
      ) : null}
    </div>
  );
}
