import Link from "next/link";
import { WifiOff, RefreshCw, CalendarDays } from "lucide-react";
import { DaymarkLogo } from "@/components/DaymarkLogo";

export const metadata = {
  title: "Offline",
};

export default function OfflinePage() {
  return (
    <div className="dm-ambient-bg flex min-h-dvh flex-col items-center justify-center px-5 py-12 text-center">
      <div className="dm-card animate-dm-scale-in w-full max-w-sm rounded-3xl p-7">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
          <WifiOff className="h-6 w-6" />
        </div>
        <div className="mb-3 flex items-center justify-center gap-2">
          <DaymarkLogo size={20} />
          <span className="text-sm font-semibold tracking-tight text-ink">
            Daymark
          </span>
        </div>
        <h1 className="text-lg font-semibold tracking-tight text-ink">
          You&apos;re offline
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          This screen hasn&apos;t been saved on your device yet. Open Today to
          keep checking off tasks, habits, and notes offline — everything will
          sync once you reconnect.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            href="/today"
            className="dm-accent-btn inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white"
          >
            <CalendarDays className="h-4 w-4" />
            Open cached Today
          </Link>
          <a
            href="/today"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface-muted/60 px-4 py-2.5 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry connection
          </a>
        </div>
      </div>
    </div>
  );
}
