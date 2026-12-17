"use client";

import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { makeId } from "@/lib/format";

export type ToastTone = "info" | "warn" | "success";

export interface Toast {
  id: string;
  tone: ToastTone;
  title: string;
  body?: string;
  action?: { label: string; onClick: () => void };
}

export function useToasts(defaultMs = 4800) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef(new Map<string, number>());

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) window.clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const push = useCallback(
    (toast: Omit<Toast, "id">, ms = defaultMs) => {
      const id = makeId("t_");
      setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
      timers.current.set(id, window.setTimeout(() => dismiss(id), ms));
      return id;
    },
    [defaultMs, dismiss],
  );

  useEffect(() => {
    const map = timers.current;
    return () => map.forEach((t) => window.clearTimeout(t));
  }, []);

  return { toasts, push, dismiss };
}

const toneStyles: Record<ToastTone, { icon: typeof Info; ring: string; iconColor: string }> = {
  info: { icon: Info, ring: "ring-cream-300", iconColor: "text-terra" },
  warn: { icon: AlertTriangle, ring: "ring-cherry/30", iconColor: "text-cherry" },
  success: { icon: CheckCircle2, ring: "ring-basil/30", iconColor: "text-basil" },
};

export function ToastStack({
  toasts,
  onDismiss,
  className = "",
}: {
  toasts: Toast[];
  onDismiss: (id: string) => void;
  className?: string;
}) {
  return (
    <div
      aria-live="polite"
      className={`pointer-events-none fixed inset-x-0 z-[60] mx-auto flex w-full max-w-md flex-col gap-2 px-4 ${className}`}
    >
      {toasts.map((t) => {
        const s = toneStyles[t.tone];
        const Icon = s.icon;
        return (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-2xl bg-white/95 p-3.5 pr-2 shadow-lg shadow-espresso/10 ring-1 backdrop-blur animate-toast-in ${s.ring}`}
          >
            <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${s.iconColor}`} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-snug text-espresso">{t.title}</p>
              {t.body && <p className="mt-0.5 text-[13px] leading-snug text-espresso-500">{t.body}</p>}
            </div>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action?.onClick();
                  onDismiss(t.id);
                }}
                className="shrink-0 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-terra-600 hover:bg-terra-50"
              >
                {t.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Chiudi notifica"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-espresso-400 hover:bg-cream-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
