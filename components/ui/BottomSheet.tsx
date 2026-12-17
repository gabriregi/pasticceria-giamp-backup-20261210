"use client";

import { X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useLang } from "@/lib/i18n";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Hide the default close button (e.g. for custom headers). */
  hideClose?: boolean;
}

/** Mobile-first slide-up sheet; becomes a centered card on wider screens. */
export function BottomSheet({ open, onClose, label, children, footer, hideClose }: BottomSheetProps) {
  const { t } = useLang();
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
      return;
    }
    setClosing(true);
    const t = window.setTimeout(() => {
      setMounted(false);
      setClosing(false);
    }, 210);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!mounted) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      <button
        type="button"
        aria-label={t("Chiudi", "Close")}
        tabIndex={-1}
        onClick={onClose}
        className={`absolute inset-0 bg-espresso/45 backdrop-blur-[2px] ${closing ? "animate-fade-out" : "animate-fade-in"}`}
      />
      <div
        className={`relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] bg-cream shadow-2xl shadow-espresso/30 sm:rounded-[28px] ${
          closing ? "animate-sheet-down sm:animate-fade-out" : "animate-sheet-up sm:animate-rise"
        }`}
      >
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden>
          <span className="h-1.5 w-10 rounded-full bg-cream-300" />
        </div>
        {!hideClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Chiudi", "Close")}
            className="absolute right-4 top-4 z-10 grid h-9 w-9 place-items-center rounded-full bg-cream-100 text-espresso-700 transition hover:bg-cream-200 active:scale-95"
          >
            <X className="h-[18px] w-[18px]" />
          </button>
        )}
        <div className="flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer && (
          <div className="border-t border-cream-200 bg-cream/95 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
