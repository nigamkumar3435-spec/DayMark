export default function AppLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="space-y-2">
        <div className="h-3 w-24 rounded-md bg-surface-muted" />
        <div className="h-8 w-52 rounded-lg bg-surface-muted" />
        <div className="flex gap-2 pt-1">
          <div className="h-6 w-28 rounded-full bg-surface-muted" />
          <div className="h-6 w-24 rounded-full bg-surface-muted" />
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="h-4 w-32 rounded bg-surface-muted" />
        <div className="h-16 rounded-2xl border border-border-subtle bg-surface" />
        <div className="h-16 rounded-2xl border border-border-subtle bg-surface" />
        <div className="h-16 rounded-2xl border border-border-subtle bg-surface" />
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        <div className="h-14 rounded-xl border border-border-subtle bg-surface" />
        <div className="h-14 rounded-xl border border-border-subtle bg-surface" />
      </div>
    </div>
  );
}
