"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArchiveRestore,
  ArrowUpRight,
  CalendarPlus,
  ExternalLink,
  Lightbulb,
  Link2,
  Pencil,
  Search,
  StickyNote,
  Trash2,
  Check,
  X,
} from "lucide-react";
import { formatTimestampTime } from "@/lib/dates";
import { emitDataChanged, onDataChanged } from "@/lib/events";
import {
  countOutboxEntries,
  deleteInboxCacheItem,
  getInboxCache,
  getTodayCache,
  putInboxCacheItem,
  replaceInboxCache,
  saveTodayCache,
} from "@/lib/offline/db";
import {
  isBrowserOnline,
  isLikelyNetworkError,
  isTempId,
  makeTempId,
  queueOfflineMutation,
} from "@/lib/offline/sync";
import {
  INBOX_ITEM_TYPES,
  type InboxItemRecord,
  type InboxItemType,
  type TaskRecord,
} from "@/lib/types";
import { detectInboxType, extractHostname, safeHref } from "@/lib/urls";
import { useToast } from "../ToastProvider";
import { useCurrentUser } from "../UserContext";

const TYPE_META: Record<
  InboxItemType,
  { label: string; icon: typeof StickyNote; badgeClass: string }
> = {
  note: {
    label: "Note",
    icon: StickyNote,
    badgeClass:
      "bg-stone-100 text-stone-700 border-stone-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  },
  link: {
    label: "Link",
    icon: Link2,
    badgeClass:
      "bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/20",
  },
  idea: {
    label: "Idea",
    icon: Lightbulb,
    badgeClass:
      "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20",
  },
};

export function InboxView({
  initialItems,
  initialActiveCount,
}: {
  initialItems: InboxItemRecord[];
  initialActiveCount: number;
}) {
  const { user, todayKey, inboxCount, setInboxCount } = useCurrentUser();
  const { toast } = useToast();

  const [items, setItems] = useState<InboxItemRecord[]>(initialItems);
  const [view, setView] = useState<"active" | "archived">("active");
  const [typeFilter, setTypeFilter] = useState<"all" | InboxItemType>("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);

  const [content, setContent] = useState("");
  const [newType, setNewType] = useState<InboxItemType>("note");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editType, setEditType] = useState<InboxItemType>("note");

  useEffect(() => {
    void (async () => {
      const pending = await countOutboxEntries();
      if (!isBrowserOnline() || pending > 0) {
        const cached = await getInboxCache({ archived: false });
        if (cached.length > 0 || !isBrowserOnline()) {
          setItems(cached);
          setInboxCount(cached.length);
          return;
        }
      }
      setInboxCount(initialActiveCount);
      await replaceInboxCache(initialItems, false);
    })();
  }, [initialActiveCount, initialItems, setInboxCount]);

  const fetchItems = useCallback(
    async (opts?: { archived?: boolean; q?: string }) => {
      const archived = opts?.archived ?? view === "archived";
      const searchQ = opts?.q ?? query;
      setLoading(true);
      try {
        if (!isBrowserOnline()) {
          const cached = await getInboxCache({ archived, query: searchQ });
          setItems(cached);
          if (!archived && !searchQ.trim()) setInboxCount(cached.length);
          return;
        }
        const params = new URLSearchParams({
          archived: archived ? "1" : "0",
        });
        if (searchQ.trim()) params.set("q", searchQ.trim());
        const res = await fetch(`/api/inbox?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          items: InboxItemRecord[];
          activeCount: number;
        };
        setItems(json.items);
        setInboxCount(json.activeCount);
        if (!searchQ.trim()) {
          await replaceInboxCache(json.items, archived);
        }
      } catch {
        const cached = await getInboxCache({ archived, query: searchQ });
        setItems(cached);
      } finally {
        setLoading(false);
      }
    },
    [query, setInboxCount, view]
  );

  useEffect(() => {
    return onDataChanged((scope) => {
      if (scope === "inbox" || scope === "all") {
        void fetchItems();
      }
    });
  }, [fetchItems]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchItems({ archived: view === "archived", q: query });
    }, query ? 180 : 0);
    return () => window.clearTimeout(timer);
  }, [view, query, fetchItems]);

  const filteredItems = useMemo(() => {
    if (typeFilter === "all") return items;
    return items.filter((item) => item.type === typeFilter);
  }, [items, typeFilter]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const clean = content.trim();
    if (!clean) {
      setFormError("Write a note, link, or idea first.");
      return;
    }

    setSubmitting(true);
    setFormError(null);

    const addOffline = async () => {
      const tempId = makeTempId();
      const optimisticItem: InboxItemRecord = {
        id: tempId,
        userId: user.id,
        content: clean,
        type: newType,
        isArchived: false,
        createdAt: new Date().toISOString(),
      };
      await putInboxCacheItem(optimisticItem);
      await queueOfflineMutation({
        entity: "inbox",
        method: "POST",
        url: "/api/inbox",
        body: { content: clean, type: newType },
        tempId,
      });
      setContent("");
      setNewType("note");
      setInboxCount(inboxCount + 1);
      if (view === "active") {
        setItems((prev) => [optimisticItem, ...prev]);
      } else {
        setView("active");
      }
      toast({ message: "Saved offline to Inbox", variant: "success" });
    };

    if (!isBrowserOnline()) {
      await addOffline();
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch("/api/inbox", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: clean, type: newType }),
      });
      const json = (await res.json()) as {
        item?: InboxItemRecord;
        activeCount?: number;
        error?: string;
      };
      if (!res.ok || !json.item) {
        setFormError(json.error ?? "Could not save item.");
        return;
      }
      await putInboxCacheItem(json.item);
      setContent("");
      setNewType("note");
      if (typeof json.activeCount === "number") setInboxCount(json.activeCount);
      if (view === "active") {
        setItems((prev) => [json.item!, ...prev]);
      } else {
        setView("active");
      }
      toast({ message: "Saved to Inbox", variant: "success" });
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await addOffline();
      } else {
        setFormError("Could not save item.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConvertToToday(item: InboxItemRecord) {
    const convertOffline = async () => {
      const nowIso = new Date().toISOString();
      const updatedInbox: InboxItemRecord = { ...item, isArchived: true };
      await putInboxCacheItem(updatedInbox);
      const cachedToday = await getTodayCache(todayKey);
      if (cachedToday) {
        const tempTask: TaskRecord = {
          id: makeTempId(),
          userId: user.id,
          title:
            item.content.length > 180
              ? `${item.content.slice(0, 177).trimEnd()}...`
              : item.content,
          notes:
            item.content.length > 180 || item.type === "link"
              ? item.content
              : "",
          scheduledDate: todayKey,
          isTopPriority: false,
          category: "work",
          estimatedMins: null,
          isCompleted: false,
          completedAt: null,
          sortOrder: cachedToday.tasks.length,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        await saveTodayCache({
          ...cachedToday,
          tasks: [...cachedToday.tasks, tempTask],
          activeInboxCount: Math.max(0, cachedToday.activeInboxCount - 1),
        });
      }
      await queueOfflineMutation({
        entity: "inbox",
        method: "POST",
        url: `/api/inbox/${item.id}/convert`,
        body: { scheduledDate: todayKey },
      });
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      setInboxCount(Math.max(0, inboxCount - 1));
      emitDataChanged("tasks");
      toast({
        message: "Moved to Today (will sync when online)",
        variant: "success",
      });
    };

    if (!isBrowserOnline()) {
      await convertOffline();
      return;
    }

    try {
      const res = await fetch(`/api/inbox/${item.id}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scheduledDate: todayKey }),
      });
      const json = (await res.json()) as {
        inboxItem?: InboxItemRecord;
        activeCount?: number;
        error?: string;
      };
      if (!res.ok) {
        toast({
          message: json.error ?? "Could not move to Today.",
          variant: "error",
        });
        return;
      }
      if (json.inboxItem) await putInboxCacheItem(json.inboxItem);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      if (typeof json.activeCount === "number") setInboxCount(json.activeCount);
      emitDataChanged("tasks");
      toast({
        message: "Moved to Today's tasks",
        variant: "success",
      });
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await convertOffline();
      } else {
        toast({ message: "Could not convert item.", variant: "error" });
      }
    }
  }

  async function handleToggleArchive(item: InboxItemRecord) {
    const nextArchived = !item.isArchived;
    const applyOffline = async () => {
      await putInboxCacheItem({ ...item, isArchived: nextArchived });
      await queueOfflineMutation({
        entity: "inbox",
        method: "PATCH",
        url: `/api/inbox/${item.id}`,
        body: { isArchived: nextArchived },
      });
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      setInboxCount(Math.max(0, inboxCount + (nextArchived ? -1 : 1)));
      toast({
        message: nextArchived
          ? "Archived offline"
          : "Restored offline to Inbox",
      });
    };

    if (!isBrowserOnline()) {
      await applyOffline();
      return;
    }

    try {
      const res = await fetch(`/api/inbox/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isArchived: nextArchived }),
      });
      const json = (await res.json()) as {
        item?: InboxItemRecord;
        activeCount?: number;
        error?: string;
      };
      if (!res.ok) {
        toast({ message: json.error ?? "Update failed.", variant: "error" });
        return;
      }
      if (json.item) await putInboxCacheItem(json.item);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      if (typeof json.activeCount === "number") setInboxCount(json.activeCount);
      toast({
        message: nextArchived ? "Archived item" : "Restored to Inbox",
      });
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await applyOffline();
      } else {
        toast({ message: "Could not update item.", variant: "error" });
      }
    }
  }

  async function handleSaveEdit(itemId: string) {
    const clean = editContent.trim();
    if (!clean) return;
    const existing = items.find((i) => i.id === itemId);
    if (!existing) return;

    const saveOffline = async () => {
      const updated = { ...existing, content: clean, type: editType };
      await putInboxCacheItem(updated);
      await queueOfflineMutation({
        entity: "inbox",
        method: "PATCH",
        url: `/api/inbox/${itemId}`,
        body: { content: clean, type: editType },
      });
      setItems((prev) => prev.map((i) => (i.id === itemId ? updated : i)));
      setEditingId(null);
      toast({ message: "Updated offline", variant: "success" });
    };

    if (!isBrowserOnline()) {
      await saveOffline();
      return;
    }

    try {
      const res = await fetch(`/api/inbox/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: clean, type: editType }),
      });
      const json = (await res.json()) as { item?: InboxItemRecord };
      if (!res.ok || !json.item) {
        toast({ message: "Could not save edit.", variant: "error" });
        return;
      }
      await putInboxCacheItem(json.item);
      setItems((prev) =>
        prev.map((i) => (i.id === itemId ? json.item! : i))
      );
      setEditingId(null);
      toast({ message: "Updated", variant: "success" });
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await saveOffline();
      } else {
        toast({ message: "Could not save edit.", variant: "error" });
      }
    }
  }

  async function handleDelete(itemId: string) {
    await deleteInboxCacheItem(itemId);
    setItems((prev) => prev.filter((i) => i.id !== itemId));

    if (!isBrowserOnline()) {
      await queueOfflineMutation({
        entity: "inbox",
        method: "DELETE",
        url: `/api/inbox/${itemId}`,
      });
      setInboxCount(Math.max(0, inboxCount - 1));
      toast({ message: "Deleted offline" });
      return;
    }

    try {
      const res = await fetch(`/api/inbox/${itemId}`, { method: "DELETE" });
      const json = (await res.json()) as { activeCount?: number };
      if (!res.ok) {
        toast({ message: "Could not delete item.", variant: "error" });
        return;
      }
      if (typeof json.activeCount === "number") setInboxCount(json.activeCount);
      toast({ message: "Deleted" });
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await queueOfflineMutation({
          entity: "inbox",
          method: "DELETE",
          url: `/api/inbox/${itemId}`,
        });
      } else {
        toast({ message: "Could not delete item.", variant: "error" });
      }
    }
  }

  return (
    <div className="animate-dm-fade-up space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[28px]">
            Inbox
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Park quick notes, links, and ideas until you&apos;re ready to act —
            even offline.
          </p>
        </div>

        <Link
          href="/today"
          className="inline-flex items-center gap-1 text-xs font-medium text-ink-subtle transition-colors hover:text-accent"
        >
          Back to Today
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </header>

      <form
        onSubmit={(e) => void handleAdd(e)}
        className="dm-card rounded-2xl p-4 transition-colors focus-within:border-accent/60"
      >
        <textarea
          value={content}
          onChange={(e) => {
            const next = e.target.value;
            setContent(next);
            if (formError) setFormError(null);
            const detected = detectInboxType(next);
            if (detected === "link") setNewType("link");
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              void handleAdd(e);
            }
          }}
          rows={2}
          maxLength={2000}
          placeholder="Brain dump a note, paste a URL, or jot down an idea…"
          className="w-full resize-none bg-transparent text-sm leading-relaxed text-ink placeholder:text-ink-subtle focus:outline-none"
        />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle/70 pt-3">
          <div className="flex flex-wrap gap-1.5">
            {INBOX_ITEM_TYPES.map((t) => {
              const meta = TYPE_META[t];
              const Icon = meta.icon;
              const active = newType === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setNewType(t)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "border-accent/40 bg-accent-soft text-accent"
                      : "border-border-subtle bg-canvas text-ink-muted hover:text-ink"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {meta.label}
                </button>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={submitting || !content.trim()}
            className="dm-accent-btn rounded-xl px-4 py-2 text-xs font-medium text-white disabled:opacity-40"
          >
            {submitting ? "Saving…" : "Capture"}
          </button>
        </div>

        {formError ? (
          <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">
            {formError}
          </p>
        ) : null}
      </form>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-border-subtle bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setView("active")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                view === "active"
                  ? "bg-surface-muted text-ink"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setView("archived")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                view === "archived"
                  ? "bg-surface-muted text-ink"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Archived
            </button>
          </div>

          <div className="flex items-center gap-1">
            {(["all", ...INBOX_ITEM_TYPES] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                  typeFilter === t
                    ? "bg-accent-soft text-accent"
                    : "text-ink-subtle hover:bg-surface-muted hover:text-ink"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full sm:w-56">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search inbox…"
            aria-label="Search inbox items"
            className="w-full rounded-xl border border-border-subtle bg-surface py-2 pr-3 pl-8 text-xs text-ink placeholder:text-ink-subtle focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      {loading && items.length === 0 ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-20 animate-pulse rounded-2xl border border-border-subtle bg-surface-muted/60"
            />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-strong bg-surface/55 px-6 py-12 text-center">
          <p className="text-sm font-medium text-ink-muted">
            {query.trim()
              ? "No matching items found"
              : view === "active"
                ? "Inbox zero — nicely clear ✨"
                : "No archived items yet"}
          </p>
          <p className="mt-1 text-xs text-ink-subtle">
            {query.trim()
              ? "Try a different keyword or filter."
              : view === "active"
                ? "Use Ctrl/⌘ + K anywhere to capture thoughts without breaking flow."
                : "Items you move to Today or archive will live here."}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item) => {
            const meta = TYPE_META[item.type];
            const Icon = meta.icon;
            const linkHref =
              item.type === "link" ? safeHref(item.content) : null;
            const isEditing = editingId === item.id;
            const isPending = isTempId(item.id);

            return (
              <article
                key={item.id}
                className="dm-card dm-card-interactive rounded-2xl p-4"
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      rows={3}
                      maxLength={2000}
                      className="w-full resize-none rounded-xl border border-border-subtle bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex gap-1.5">
                        {INBOX_ITEM_TYPES.map((t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setEditType(t)}
                            className={`rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${
                              editType === t
                                ? "border-accent/40 bg-accent-soft text-accent"
                                : "border-border-subtle text-ink-muted"
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:bg-surface-muted"
                        >
                          <X className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(item.id)}
                          className="dm-accent-btn inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-white"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Save
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${meta.badgeClass}`}
                        >
                          <Icon className="h-3 w-3" />
                          {meta.label}
                        </span>
                        <span className="text-[11px] text-ink-subtle">
                          {formatTimestampTime(item.createdAt, user.timezone)}
                        </span>
                        {isPending ? (
                          <span className="rounded-full bg-amber-100/80 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                            Pending sync
                          </span>
                        ) : null}
                      </div>

                      {linkHref ? (
                        <a
                          href={linkHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group/link flex items-center gap-2 break-all text-sm font-medium text-accent hover:underline"
                        >
                          <span>{extractHostname(linkHref)}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-75" />
                        </a>
                      ) : null}

                      <p
                        className={`whitespace-pre-wrap break-words text-sm leading-relaxed ${
                          linkHref ? "text-xs text-ink-subtle" : "text-ink"
                        }`}
                      >
                        {item.content}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1">
                      {!item.isArchived ? (
                        <button
                          type="button"
                          onClick={() => void handleConvertToToday(item)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-accent/30 bg-accent-soft px-3 py-1.5 text-xs font-medium text-accent transition-all hover:bg-accent hover:text-white active:scale-95"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" />
                          Move to Today
                        </button>
                      ) : null}

                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.id);
                          setEditContent(item.content);
                          setEditType(item.type);
                        }}
                        aria-label="Edit item"
                        title="Edit"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleToggleArchive(item)}
                        aria-label={
                          item.isArchived ? "Restore item" : "Archive item"
                        }
                        title={item.isArchived ? "Restore" : "Archive"}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
                      >
                        {item.isArchived ? (
                          <ArchiveRestore className="h-3.5 w-3.5" />
                        ) : (
                          <Archive className="h-3.5 w-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
                        aria-label="Delete item"
                        title="Delete"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
