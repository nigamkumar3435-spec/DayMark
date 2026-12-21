"use client";

import { emitDataChanged } from "../events";
import {
  addOutboxEntry,
  clearAllOfflineStores,
  countOutboxEntries,
  deleteOutboxEntry,
  getMeta,
  listOutboxEntries,
  replaceHabitsCache,
  replaceInboxCache,
  saveHistoryCache,
  saveTodayCache,
  setMeta,
  updateOutboxEntry,
  type OutboxEntity,
} from "./db";
import type { TodayDashboardPayload } from "@/components/today/TodayDashboard";
import type {
  HabitWithStats,
  HistoryResponse,
  InboxItemRecord,
} from "../types";

export const TEMP_ID_PREFIX = "offline-temp-";
const OUTBOX_CHANGED_EVENT = "daymark:outbox-changed";

export function isTempId(id: string): boolean {
  return id.startsWith(TEMP_ID_PREFIX);
}

export function makeTempId(): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${TEMP_ID_PREFIX}${rand}`;
}

export function emitOutboxChanged(count?: number): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(OUTBOX_CHANGED_EVENT, { detail: { count } })
  );
}

export function onOutboxChanged(handler: (count?: number) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const listener = (e: Event) => {
    const custom = e as CustomEvent<{ count?: number }>;
    handler(custom.detail?.count);
  };
  window.addEventListener(OUTBOX_CHANGED_EVENT, listener);
  return () => window.removeEventListener(OUTBOX_CHANGED_EVENT, listener);
}

export function isBrowserOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine !== false;
}

export function isLikelyNetworkError(error: unknown): boolean {
  if (!isBrowserOnline()) return true;
  if (error instanceof TypeError) return true;
  if (error instanceof DOMException && error.name === "AbortError") return true;
  return false;
}

export async function requestBackgroundSync(): Promise<void> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return;
  }
  try {
    const reg = await navigator.serviceWorker.ready;
    if ("sync" in reg) {
      await (reg as ServiceWorkerRegistration & { sync: { register: (tag: string) => Promise<void> } }).sync.register("daymark-sync");
    }
  } catch {
    // Background Sync is optional progressive enhancement on Android Chrome
  }
}

export async function queueOfflineMutation(params: {
  entity: OutboxEntity;
  method: "POST" | "PATCH" | "PUT" | "DELETE";
  url: string;
  body?: unknown;
  tempId?: string;
}): Promise<number> {
  const clientId = makeTempId();
  await addOutboxEntry({
    clientId,
    tempId: params.tempId,
    entity: params.entity,
    method: params.method,
    url: params.url,
    body: params.body,
  });
  const count = await countOutboxEntries();
  emitOutboxChanged(count);
  void requestBackgroundSync();
  return count;
}

let flushInFlight: Promise<{
  synced: number;
  failed: number;
  remaining: number;
  authRequired: boolean;
}> | null = null;

function rewriteUrlIds(url: string, idMap: Map<string, string>): string {
  let next = url;
  for (const [tempId, realId] of idMap.entries()) {
    if (next.includes(tempId)) {
      next = next.split(tempId).join(realId);
    }
  }
  return next;
}

function rewriteBodyIds(body: unknown, idMap: Map<string, string>): unknown {
  if (!body || idMap.size === 0) return body;
  const serialized = JSON.stringify(body);
  let next = serialized;
  for (const [tempId, realId] of idMap.entries()) {
    if (next.includes(tempId)) {
      next = next.split(tempId).join(realId);
    }
  }
  return JSON.parse(next);
}

/**
 * Replays queued offline mutations sequentially in FIFO order, mapping
 * offline temporary IDs to canonical server UUIDs as POST requests resolve.
 */
export async function flushOutbox(): Promise<{
  synced: number;
  failed: number;
  remaining: number;
  authRequired: boolean;
}> {
  if (typeof window === "undefined" || !isBrowserOnline()) {
    const remaining = await countOutboxEntries();
    return { synced: 0, failed: 0, remaining, authRequired: false };
  }
  if (flushInFlight) return flushInFlight;

  flushInFlight = (async () => {
    const entries = await listOutboxEntries();
    if (entries.length === 0) {
      emitOutboxChanged(0);
      return { synced: 0, failed: 0, remaining: 0, authRequired: false };
    }

    const tempIdMap =
      new Map<string, string>(
        Object.entries((await getMeta<Record<string, string>>("tempIdMap")) ?? {})
      );
    let synced = 0;
    let failed = 0;
    let authRequired = false;

    for (const entry of entries) {
      if (entry.id === undefined) continue;

      const resolvedUrl = rewriteUrlIds(entry.url, tempIdMap);
      const resolvedBody = rewriteBodyIds(entry.body, tempIdMap);

      // If this references a temp ID that was already created and deleted offline, drop cleanly.
      if (resolvedUrl.includes(TEMP_ID_PREFIX) && entry.method !== "POST") {
        await deleteOutboxEntry(entry.id);
        continue;
      }

      try {
        const res = await fetch(resolvedUrl, {
          method: entry.method,
          headers:
            resolvedBody !== undefined
              ? { "Content-Type": "application/json" }
              : undefined,
          body:
            resolvedBody !== undefined ? JSON.stringify(resolvedBody) : undefined,
        });

        if (res.status === 401) {
          authRequired = true;
          break;
        }

        // If offline Top 3 limit collides on sync, retry gently with allowOverLimit
        // so user's offline work is never silently lost.
        if (
          res.status === 409 &&
          entry.entity === "task" &&
          resolvedBody &&
          typeof resolvedBody === "object"
        ) {
          const errJson = (await res.json().catch(() => ({}))) as {
            code?: string;
          };
          if (errJson.code === "TOP_PRIORITY_LIMIT") {
            const retryRes = await fetch(resolvedUrl, {
              method: entry.method,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...(resolvedBody as Record<string, unknown>),
                allowOverLimit: true,
              }),
            });
            if (retryRes.ok) {
              const retryJson = (await retryRes.json().catch(() => ({}))) as {
                task?: { id?: string };
              };
              if (entry.tempId && retryJson.task?.id) {
                tempIdMap.set(entry.tempId, retryJson.task.id);
              }
              await deleteOutboxEntry(entry.id);
              synced += 1;
              continue;
            }
          }
        }

        // Resource already gone on server -> treat DELETE/PATCH cleanly as reconciled
        if (res.status === 404 && entry.method !== "POST") {
          await deleteOutboxEntry(entry.id);
          synced += 1;
          continue;
        }

        if (!res.ok) {
          const nextRetries = entry.retries + 1;
          if (res.status >= 400 && res.status < 500 && nextRetries >= 2) {
            // Drop permanently invalid 4xx request so it doesn't wedge the queue
            await deleteOutboxEntry(entry.id);
            failed += 1;
          } else {
            await updateOutboxEntry({
              ...entry,
              retries: nextRetries,
              lastError: `HTTP ${res.status}`,
            });
            failed += 1;
          }
          continue;
        }

        if (entry.tempId && entry.method === "POST") {
          const json = (await res.json().catch(() => ({}))) as {
            task?: { id?: string };
            item?: { id?: string };
            habit?: { id?: string };
          };
          const realId = json.task?.id ?? json.item?.id ?? json.habit?.id;
          if (realId) {
            tempIdMap.set(entry.tempId, realId);
          }
        }

        await deleteOutboxEntry(entry.id);
        synced += 1;
      } catch {
        // Network dropped mid-sync; stop and preserve remaining items in FIFO order
        break;
      }
    }

    const remaining = await countOutboxEntries();
    if (remaining === 0) {
      await setMeta("tempIdMap", {});
      await setMeta("lastSyncedAt", new Date().toISOString());
    } else {
      await setMeta("tempIdMap", Object.fromEntries(tempIdMap.entries()));
    }

    emitOutboxChanged(remaining);
    if (synced > 0) {
      emitDataChanged("all");
    }

    return { synced, failed, remaining, authRequired };
  })();

  try {
    return await flushInFlight;
  } finally {
    flushInFlight = null;
  }
}

/**
 * Warms both IndexedDB data caches and Service Worker HTML/asset caches
 * so every Daymark screen opens instantaneously offline on Android.
 */
export async function warmOfflineCache(todayKey: string): Promise<boolean> {
  if (typeof window === "undefined" || !isBrowserOnline()) return false;

  try {
    const [todayRes, inboxActiveRes, inboxArchivedRes, habitsRes, historyRes] =
      await Promise.all([
        fetch(`/api/today?date=${encodeURIComponent(todayKey)}`, {
          cache: "no-store",
        }),
        fetch("/api/inbox?archived=0", { cache: "no-store" }),
        fetch("/api/inbox?archived=1", { cache: "no-store" }),
        fetch("/api/habits?archived=all", { cache: "no-store" }),
        fetch("/api/history?days=30", { cache: "no-store" }),
      ]);

    if (todayRes.ok) {
      const todayJson = (await todayRes.json()) as TodayDashboardPayload;
      await saveTodayCache(todayJson);
    }
    if (inboxActiveRes.ok) {
      const inboxJson = (await inboxActiveRes.json()) as {
        items: InboxItemRecord[];
      };
      await replaceInboxCache(inboxJson.items, false);
    }
    if (inboxArchivedRes.ok) {
      const archivedJson = (await inboxArchivedRes.json()) as {
        items: InboxItemRecord[];
      };
      await replaceInboxCache(archivedJson.items, true);
    }
    if (habitsRes.ok) {
      const habitsJson = (await habitsRes.json()) as {
        habits: HabitWithStats[];
      };
      await replaceHabitsCache(habitsJson.habits);
    }
    if (historyRes.ok) {
      const histJson = (await historyRes.json()) as HistoryResponse;
      await saveHistoryCache("30d", histJson);
    }

    // Tell service worker to cache HTML + static chunks for all main app routes
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      reg.active?.postMessage({
        type: "CACHE_URLS",
        urls: ["/today", "/inbox", "/habits", "/history", "/settings"],
      });
    }

    await setMeta("lastWarmedAt", new Date().toISOString());
    return true;
  } catch {
    return false;
  }
}

export async function clearPrivateOfflineState(): Promise<void> {
  await clearAllOfflineStores();
  emitOutboxChanged(0);
  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      reg.active?.postMessage({ type: "CLEAR_PRIVATE_CACHES" });
    } catch {
      // ignore
    }
  }
}
