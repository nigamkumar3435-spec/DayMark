"use client";

import type { TodayDashboardPayload } from "@/components/today/TodayDashboard";
import type {
  HabitWithStats,
  HistoryResponse,
  InboxItemRecord,
} from "../types";

const DB_NAME = "daymark_offline_v1";
const DB_VERSION = 1;

export type OutboxEntity = "task" | "inbox" | "habit" | "review" | "settings";

export interface OutboxEntry {
  id?: number;
  clientId: string;
  tempId?: string;
  entity: OutboxEntity;
  method: "POST" | "PATCH" | "PUT" | "DELETE";
  url: string;
  body?: unknown;
  createdAt: string;
  retries: number;
  lastError?: string;
}

export interface OfflineMeta {
  key: string;
  value: unknown;
}

function isIndexedDbAvailable(): boolean {
  return typeof window !== "undefined" && "indexedDB" in window;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openOfflineDb(): Promise<IDBDatabase> {
  if (!isIndexedDbAvailable()) {
    return Promise.reject(new Error("IndexedDB unavailable"));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("meta")) {
        db.createObjectStore("meta", { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains("todayCache")) {
        db.createObjectStore("todayCache", { keyPath: "dateKey" });
      }
      if (!db.objectStoreNames.contains("inboxCache")) {
        db.createObjectStore("inboxCache", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("habitsCache")) {
        db.createObjectStore("habitsCache", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("historyCache")) {
        db.createObjectStore("historyCache", { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains("outbox")) {
        db.createObjectStore("outbox", {
          keyPath: "id",
          autoIncrement: true,
        });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error("Failed to open offline DB"));
    };
  });

  return dbPromise;
}

function txPromise<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T> | void
): Promise<T | undefined> {
  return openOfflineDb().then(
    (db) =>
      new Promise<T | undefined>((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        let req: IDBRequest<T> | void;
        try {
          req = fn(store);
        } catch (err) {
          reject(err);
          return;
        }
        let resultValue: T | undefined;
        if (req) {
          req.onsuccess = () => {
            resultValue = req.result;
          };
        }
        tx.oncomplete = () => resolve(resultValue);
        tx.onerror = () => reject(tx.error ?? new Error("IndexedDB tx error"));
        tx.onabort = () => reject(tx.error ?? new Error("IndexedDB tx aborted"));
      })
  );
}

// ---------------------------------------------------------------------------
// Meta
// ---------------------------------------------------------------------------

export async function getMeta<T>(key: string): Promise<T | null> {
  if (!isIndexedDbAvailable()) return null;
  try {
    const rec = await txPromise<OfflineMeta | undefined>("meta", "readonly", (s) =>
      s.get(key)
    );
    return rec ? (rec.value as T) : null;
  } catch {
    return null;
  }
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  try {
    await txPromise("meta", "readwrite", (s) => s.put({ key, value }));
  } catch {
    // ignore storage quota errors cleanly
  }
}

// ---------------------------------------------------------------------------
// Today Snapshot Cache
// ---------------------------------------------------------------------------

export async function saveTodayCache(
  payload: TodayDashboardPayload
): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  try {
    await txPromise("todayCache", "readwrite", (s) =>
      s.put({
        ...payload,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch {
    // ignore
  }
}

export async function getTodayCache(
  dateKey: string
): Promise<TodayDashboardPayload | null> {
  if (!isIndexedDbAvailable()) return null;
  try {
    const rec = await txPromise<TodayDashboardPayload | undefined>(
      "todayCache",
      "readonly",
      (s) => s.get(dateKey)
    );
    return rec ?? null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Inbox Cache
// ---------------------------------------------------------------------------

export async function replaceInboxCache(
  items: InboxItemRecord[],
  archivedFlag: boolean
): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("inboxCache", "readwrite");
      const store = tx.objectStore("inboxCache");
      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const existing = getAllReq.result as InboxItemRecord[];
        for (const row of existing) {
          if (Boolean(row.isArchived) === archivedFlag) {
            store.delete(row.id);
          }
        }
        for (const item of items) {
          store.put(item);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function putInboxCacheItem(item: InboxItemRecord): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  try {
    await txPromise("inboxCache", "readwrite", (s) => s.put(item));
  } catch {
    // ignore
  }
}

export async function deleteInboxCacheItem(id: string): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  try {
    await txPromise("inboxCache", "readwrite", (s) => s.delete(id));
  } catch {
    // ignore
  }
}

export async function getInboxCache(options?: {
  archived?: boolean;
  query?: string;
}): Promise<InboxItemRecord[]> {
  if (!isIndexedDbAvailable()) return [];
  try {
    const all =
      (await txPromise<InboxItemRecord[]>("inboxCache", "readonly", (s) =>
        s.getAll()
      )) ?? [];
    const q = options?.query?.trim().toLowerCase() ?? "";
    return all
      .filter((item) =>
        options?.archived !== undefined
          ? item.isArchived === options.archived
          : true
      )
      .filter((item) =>
        q ? item.content.toLowerCase().includes(q) : true
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Habits Cache
// ---------------------------------------------------------------------------

export async function replaceHabitsCache(
  habits: HabitWithStats[]
): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("habitsCache", "readwrite");
      const store = tx.objectStore("habitsCache");
      store.clear();
      for (const h of habits) {
        store.put(h);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function putHabitCacheItem(habit: HabitWithStats): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  try {
    await txPromise("habitsCache", "readwrite", (s) => s.put(habit));
  } catch {
    // ignore
  }
}

export async function deleteHabitCacheItem(id: string): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  try {
    await txPromise("habitsCache", "readwrite", (s) => s.delete(id));
  } catch {
    // ignore
  }
}

export async function getHabitsCache(): Promise<HabitWithStats[]> {
  if (!isIndexedDbAvailable()) return [];
  try {
    const all =
      (await txPromise<HabitWithStats[]>("habitsCache", "readonly", (s) =>
        s.getAll()
      )) ?? [];
    return all.sort((a, b) => {
      if (a.isArchived !== b.isArchived) return a.isArchived ? 1 : -1;
      return a.createdAt.localeCompare(b.createdAt);
    });
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// History Cache
// ---------------------------------------------------------------------------

export async function saveHistoryCache(
  key: string,
  payload: HistoryResponse
): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  try {
    await txPromise("historyCache", "readwrite", (s) =>
      s.put({ key, payload, updatedAt: new Date().toISOString() })
    );
  } catch {
    // ignore
  }
}

export async function getHistoryCache(
  key: string
): Promise<HistoryResponse | null> {
  if (!isIndexedDbAvailable()) return null;
  try {
    const rec = await txPromise<
      { key: string; payload: HistoryResponse } | undefined
    >("historyCache", "readonly", (s) => s.get(key));
    return rec?.payload ?? null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Outbox Queue
// ---------------------------------------------------------------------------

export async function addOutboxEntry(
  entry: Omit<OutboxEntry, "id" | "createdAt" | "retries">
): Promise<number> {
  const full: OutboxEntry = {
    ...entry,
    createdAt: new Date().toISOString(),
    retries: 0,
  };
  const key = await txPromise<IDBValidKey>("outbox", "readwrite", (s) =>
    s.add(full)
  );
  return typeof key === "number" ? key : -1;
}

export async function listOutboxEntries(): Promise<OutboxEntry[]> {
  if (!isIndexedDbAvailable()) return [];
  try {
    const list =
      (await txPromise<OutboxEntry[]>("outbox", "readonly", (s) =>
        s.getAll()
      )) ?? [];
    return list.sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
  } catch {
    return [];
  }
}

export async function countOutboxEntries(): Promise<number> {
  if (!isIndexedDbAvailable()) return 0;
  try {
    const count = await txPromise<number>("outbox", "readonly", (s) =>
      s.count()
    );
    return count ?? 0;
  } catch {
    return 0;
  }
}

export async function deleteOutboxEntry(id: number): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  try {
    await txPromise("outbox", "readwrite", (s) => s.delete(id));
  } catch {
    // ignore
  }
}

export async function updateOutboxEntry(entry: OutboxEntry): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  try {
    await txPromise("outbox", "readwrite", (s) => s.put(entry));
  } catch {
    // ignore
  }
}

export async function clearAllOfflineStores(): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  try {
    const db = await openOfflineDb();
    const names = [
      "meta",
      "todayCache",
      "inboxCache",
      "habitsCache",
      "historyCache",
      "outbox",
    ];
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(names, "readwrite");
      for (const n of names) {
        tx.objectStore(n).clear();
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}
