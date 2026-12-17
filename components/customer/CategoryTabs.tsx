"use client";

import { useEffect, useRef } from "react";
import { useLang } from "@/lib/i18n";
import type { Category, CategoryId } from "@/lib/types";

const ICONS: Record<CategoryId, string> = {
  caffetteria: "☕",
  brioche: "🥐",
  mignon: "🧁",
  gelateria: "🍨",
};

export function CategoryTabs({
  categories,
  active,
  onSelect,
}: {
  categories: Category[];
  active: CategoryId;
  onSelect: (id: CategoryId) => void;
}) {
  const { t } = useLang();
  const refs = useRef(new Map<CategoryId, HTMLButtonElement>());

  useEffect(() => {
    refs.current.get(active)?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [active]);

  return (
    <div className="sticky top-0 z-30 border-b border-cream-200/80 bg-cream/90 backdrop-blur-md">
      <div role="tablist" aria-label={t("Categorie del menu", "Menu categories")} className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-3">
        {categories.map((c) => {
          const isActive = c.id === active;
          return (
            <button
              key={c.id}
              ref={(el) => {
                if (el) refs.current.set(c.id, el);
              }}
              role="tab"
              aria-selected={isActive}
              type="button"
              onClick={() => onSelect(c.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-all duration-200 active:scale-95 ${
                isActive
                  ? "bg-espresso text-cream shadow-md shadow-espresso/20"
                  : "bg-white text-espresso-700 ring-1 ring-cream-200 hover:ring-cream-300"
              }`}
            >
              <span aria-hidden>{ICONS[c.id]}</span>
              {c.short}
            </button>
          );
        })}
      </div>
    </div>
  );
}
