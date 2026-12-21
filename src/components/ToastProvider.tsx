"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Check, AlertCircle, X } from "lucide-react";

interface ToastOptions {
  message: string;
  variant?: "default" | "success" | "error";
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

interface ToastItem extends ToastOptions {
  id: number;
}

interface ToastContextValue {
  toast: (options: ToastOptions | string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const idCounter = useRef(0);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (input: ToastOptions | string) => {
      const opts: ToastOptions =
        typeof input === "string" ? { message: input } : input;
      const id = ++idCounter.current;
      const duration = opts.durationMs ?? (opts.onAction ? 4800 : 2800);

      setItems((prev) => [...prev.slice(-2), { ...opts, id }]);
      window.setTimeout(() => {
        dismiss(id);
      }, duration);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-[80] flex flex-col items-center gap-2 px-4 md:inset-x-auto md:right-5 md:bottom-5 md:items-end"
      >
        {items.map((item) => (
          <div
            key={item.id}
            role="status"
            className="animate-dm-scale-in pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-ink shadow-lg shadow-black/8 dark:shadow-black/40"
          >
            {item.variant === "success" ? (
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
              </span>
            ) : item.variant === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
            ) : null}
            <span className="leading-snug">{item.message}</span>
            {item.actionLabel && item.onAction ? (
              <button
                type="button"
                onClick={() => {
                  item.onAction?.();
                  dismiss(item.id);
                }}
                className="ml-1 shrink-0 rounded-md px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
              >
                {item.actionLabel}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
              className="ml-0.5 shrink-0 rounded-md p-1 text-ink-subtle transition-colors hover:bg-surface-muted hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return ctx;
}
