"use client";

export type DataChangeScope = "tasks" | "inbox" | "habits" | "review" | "settings" | "all";

const DATA_CHANGED_EVENT = "daymark:data-changed";
const OPEN_CAPTURE_EVENT = "daymark:open-capture";

export function emitDataChanged(scope: DataChangeScope = "all"): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(DATA_CHANGED_EVENT, { detail: { scope } }));
}

export function onDataChanged(
  handler: (scope: DataChangeScope) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const listener = (event: Event) => {
    const custom = event as CustomEvent<{ scope?: DataChangeScope }>;
    handler(custom.detail?.scope ?? "all");
  };
  window.addEventListener(DATA_CHANGED_EVENT, listener);
  return () => window.removeEventListener(DATA_CHANGED_EVENT, listener);
}

export function openQuickCapture(defaultTab: "task" | "inbox" = "task"): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(OPEN_CAPTURE_EVENT, { detail: { tab: defaultTab } })
  );
}

export function onOpenQuickCapture(
  handler: (tab: "task" | "inbox") => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const listener = (event: Event) => {
    const custom = event as CustomEvent<{ tab?: "task" | "inbox" }>;
    handler(custom.detail?.tab ?? "task");
  };
  window.addEventListener(OPEN_CAPTURE_EVENT, listener);
  return () => window.removeEventListener(OPEN_CAPTURE_EVENT, listener);
}
