"use client";

import { Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { useLang } from "@/lib/i18n";

export function PillGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  hint,
  format,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  hint?: (v: T) => ReactNode;
  /** Display text for an option (the stored value stays untouched, e.g. for translation). */
  format?: (v: T) => string;
}) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-xs font-bold uppercase tracking-[0.12em] text-espresso-500">{label}</legend>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const selected = opt === value;
          return (
            <button
              key={opt}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(opt)}
              className={`rounded-full px-4 py-2.5 text-sm font-semibold transition-all duration-150 active:scale-95 ${
                selected
                  ? "bg-espresso text-cream shadow-md shadow-espresso/20"
                  : "bg-white text-espresso-700 ring-1 ring-cream-200 hover:ring-cream-300"
              }`}
            >
              {format ? format(opt) : opt}
              {hint?.(opt)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function QtyStepper({
  value,
  onChange,
  min = 1,
  max = 20,
  size = "md",
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  size?: "sm" | "md";
  label?: string;
}) {
  const { t } = useLang();
  const btn = size === "sm" ? "h-8 w-8" : "h-11 w-11";
  const icon = size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4";
  return (
    <div className="flex items-center rounded-full bg-white ring-1 ring-cream-200" role="group" aria-label={label ?? t("Quantità", "Quantity")}>
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label={t("Diminuisci", "Decrease")}
        className={`grid ${btn} place-items-center rounded-full text-espresso transition active:scale-90 disabled:opacity-30`}
      >
        <Minus className={icon} />
      </button>
      <span className={`min-w-6 text-center font-bold tabular-nums ${size === "sm" ? "text-sm" : "text-base"}`} aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label={t("Aumenta", "Increase")}
        className={`grid ${btn} place-items-center rounded-full text-espresso transition active:scale-90 disabled:opacity-30`}
      >
        <Plus className={icon} />
      </button>
    </div>
  );
}
