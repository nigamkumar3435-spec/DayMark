"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Flame,
  Inbox,
  Moon,
  Sun,
  Target,
  Sparkles,
  WifiOff,
  Smartphone,
} from "lucide-react";
import { AuthCard } from "./AuthCard";
import { DaymarkLogo } from "./DaymarkLogo";
import { ProgressRing } from "./ProgressRing";
import { useTheme } from "./ThemeProvider";

const INITIAL_DEMO_TASKS = [
  { id: 1, text: "Draft Q1 roadmap memo before standup", done: true, tag: "Work" },
  { id: 2, text: "Finish database indexing lecture notes", done: true, tag: "Study" },
  { id: 3, text: "30-minute evening walk outside", done: false, tag: "Health" },
];

const INITIAL_DEMO_HABITS = [
  { id: 1, name: "Sunlight walk", streak: 6, done: true },
  { id: 2, name: "Read 20 pages", streak: 4, done: false },
  { id: 3, name: "Deep work", streak: 3, done: true },
];

export function LandingView({
  isAuthenticated,
  googleEnabled,
}: {
  isAuthenticated: boolean;
  googleEnabled: boolean;
}) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [demoTasks, setDemoTasks] = useState(INITIAL_DEMO_TASKS);
  const [demoHabits, setDemoHabits] = useState(INITIAL_DEMO_HABITS);

  const doneTotal =
    demoTasks.filter((t) => t.done).length +
    demoHabits.filter((h) => h.done).length;
  const maxTotal = demoTasks.length + demoHabits.length;

  return (
    <div className="dm-ambient-bg dm-dot-grid min-h-dvh text-ink">
      {/* Header */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <DaymarkLogo size={28} />
          <span className="text-[16.5px] font-semibold tracking-tight">
            Daymark
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-ink-muted transition-colors hover:border-border-subtle hover:bg-surface hover:text-ink"
          >
            {resolvedTheme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          {isAuthenticated ? (
            <Link
              href="/today"
              className="dm-accent-btn flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium text-white"
            >
              Open Today
              <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden rounded-xl px-3.5 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink sm:inline-flex"
              >
                Sign in
              </Link>
              <a
                href="#get-started"
                className="dm-accent-btn flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium text-white"
              >
                Start Today
                <ArrowRight className="h-4 w-4" />
              </a>
            </>
          )}
        </div>
      </header>

      {/* Main Hero */}
      <main className="mx-auto max-w-6xl px-5 pt-6 pb-20 sm:px-8 md:pt-10">
        <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Left editorial column */}
          <div className="animate-dm-fade-up lg:col-span-7">
            <div className="inline-flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface/90 px-3 py-1 text-xs font-medium text-ink-muted shadow-xs backdrop-blur-sm">
                <span className="animate-dm-pulse-soft h-1.5 w-1.5 rounded-full bg-accent" />
                Calm daily command center
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface/80 px-3 py-1 text-xs font-medium text-ink-subtle backdrop-blur-sm">
                <Smartphone className="h-3 w-3 text-accent" />
                Android offline-ready
              </span>
            </div>

            <h1 className="mt-6 text-4xl font-semibold leading-[1.06] tracking-[-0.035em] text-ink sm:text-5xl md:text-[58px]">
              Finish what matters today,{" "}
              <span className="dm-gradient-text">without the noise.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-muted sm:text-[17px]">
              Daymark gives you one quiet, lively screen each day: pick your top
              3 priorities, keep streaks alive, capture thoughts offline on
              Android, and close out the night in 60 seconds.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href={isAuthenticated ? "/today" : "/signup"}
                className="dm-accent-btn inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-medium text-white"
              >
                Start Today
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center rounded-xl border border-border-subtle bg-surface/90 px-5 py-3 text-sm font-medium text-ink shadow-xs transition-all hover:bg-surface-muted active:scale-[0.98]"
              >
                See daily flow
              </a>
            </div>

            {/* Interactive Live Mini Preview */}
            <div className="animate-dm-float dm-card mt-11 overflow-hidden rounded-3xl">
              <div className="flex items-center justify-between border-b border-border-subtle bg-surface-muted/45 px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <ProgressRing value={doneTotal} total={maxTotal} size={42} strokeWidth={4} />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold tracking-tight">
                        Today
                      </span>
                      <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">
                        Try clicking
                      </span>
                    </div>
                    <span className="text-[11px] text-ink-subtle">
                      Interactive preview · {doneTotal}/{maxTotal} done
                    </span>
                  </div>
                </div>
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 tabular-nums dark:bg-amber-500/15 dark:text-amber-300">
                  {demoTasks.filter((t) => t.done).length} / 3 top
                </span>
              </div>

              <div className="space-y-4 p-5">
                <div className="space-y-2">
                  {demoTasks.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        setDemoTasks((prev) =>
                          prev.map((t) =>
                            t.id === item.id ? { ...t, done: !t.done } : t
                          )
                        )
                      }
                      className={`group flex w-full items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-all active:scale-[0.99] ${
                        item.done
                          ? "border-transparent bg-surface-muted/55"
                          : "border-border-subtle/80 bg-canvas/85 hover:border-accent/40"
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-all ${
                          item.done
                            ? "animate-dm-pop border-accent bg-gradient-to-br from-emerald-500 to-teal-500 text-white"
                            : "border-border-strong bg-surface group-hover:border-accent"
                        }`}
                      >
                        {item.done ? (
                          <Check className="h-3 w-3" strokeWidth={3} />
                        ) : null}
                      </span>
                      <span
                        className={`flex-1 text-sm ${
                          item.done
                            ? "text-ink-subtle line-through"
                            : "font-medium text-ink"
                        }`}
                      >
                        {item.text}
                      </span>
                      <span className="text-[11px] text-ink-subtle">
                        {item.tag}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-4">
                  {demoHabits.map((habit) => (
                    <button
                      key={habit.id}
                      type="button"
                      onClick={() =>
                        setDemoHabits((prev) =>
                          prev.map((h) =>
                            h.id === habit.id
                              ? {
                                  ...h,
                                  done: !h.done,
                                  streak: !h.done ? h.streak + 1 : h.streak - 1,
                                }
                              : h
                          )
                        )
                      }
                      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-all active:scale-95 ${
                        habit.done
                          ? "border-accent/35 bg-accent-soft text-accent"
                          : "border-border-subtle bg-canvas text-ink-muted hover:border-accent/30"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          habit.done ? "bg-accent" : "bg-border-strong"
                        }`}
                      />
                      <span>{habit.name}</span>
                      <span className="inline-flex items-center gap-0.5 text-[11px] text-amber-600 tabular-nums dark:text-amber-400">
                        <Flame
                          className={`h-3 w-3 ${
                            habit.done ? "animate-dm-flame" : ""
                          }`}
                        />
                        {habit.streak}d
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right auth column */}
          <div id="get-started" className="lg:col-span-5 lg:pt-6">
            {isAuthenticated ? (
              <div className="dm-card rounded-3xl p-7">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                  <Sparkles className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-xl font-semibold tracking-tight">
                  You&apos;re signed in
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  Your priorities, habits, inbox, and evening reviews are ready
                  on today&apos;s screen.
                </p>
                <Link
                  href="/today"
                  className="dm-accent-btn mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-white"
                >
                  Go to Today
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            ) : (
              <AuthCard
                defaultMode="register"
                googleEnabled={googleEnabled}
                compact
              />
            )}
          </div>
        </div>

        {/* Feature highlights */}
        <section
          id="how-it-works"
          className="mt-20 grid gap-5 border-t border-border-subtle pt-14 sm:grid-cols-2 lg:grid-cols-4"
        >
          {[
            {
              icon: Target,
              tint: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
              title: "Top 3 Guardrail",
              desc: "A configurable daily priority cap keeps your list honest. Carry unfinished work to tomorrow in one tap.",
            },
            {
              icon: Flame,
              tint: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
              title: "Timezone Streaks",
              desc: "Current and best streaks calculate on the server in your timezone with 7-day and 30-day dot grids.",
            },
            {
              icon: WifiOff,
              tint: "bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300",
              title: "Offline on Android",
              desc: "Install to your home screen. Add tasks, toggle habits, and save reviews offline — auto-syncs later.",
            },
            {
              icon: Inbox,
              tint: "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300",
              title: "Instant Capture",
              desc: "Hit Ctrl/⌘ + K anywhere or tap the floating + button to save notes, links, or ideas without friction.",
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="dm-card dm-card-interactive rounded-2xl p-5"
              >
                <div
                  className={`flex h-9.5 w-9.5 items-center justify-center rounded-xl ${feat.tint}`}
                >
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <h3 className="mt-4 text-[15px] font-semibold tracking-tight">
                  {feat.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                  {feat.desc}
                </p>
              </div>
            );
          })}
        </section>
      </main>

      <footer className="border-t border-border-subtle bg-surface/40 py-8 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 text-xs text-ink-subtle sm:flex-row sm:px-8">
          <div className="flex items-center gap-2">
            <DaymarkLogo size={18} />
            <span>Daymark — Calm daily planning</span>
          </div>
          <span>Private by default · Offline-first Android PWA</span>
        </div>
      </footer>
    </div>
  );
}
