"use client";

import { Ban, ChevronRight, Plus } from "lucide-react";
import { allergenLabel } from "@/data/allergens";
import { itemDescription, itemName, itemTag } from "@/data/menuEn";
import { formatEuro } from "@/lib/format";
import { useLang } from "@/lib/i18n";
import type { MenuItem } from "@/lib/types";

interface MenuItemCardProps {
  item: MenuItem;
  available: boolean;
  /** Briefly highlight because availability just changed live. */
  flash: boolean;
  qtyInCart: number;
  /** Pieces left, when the counter tracks stock for this item. */
  left?: number;
  /** An allergen filter is active but this item has no declared allergens. */
  allergensUnknown?: boolean;
  onAdd: (item: MenuItem) => void;
}

export function MenuItemCard({ item, available, flash, qtyInCart, left, allergensUnknown, onAdd }: MenuItemCardProps) {
  const { lang, t } = useLang();
  const customizable = item.customization !== "none";
  const name = itemName(item, lang);
  const tag = itemTag(item, lang);
  const capped = left !== undefined && qtyInCart >= left;
  const canAdd = available && !(capped && !customizable);

  return (
    <article
      className={`relative flex items-center gap-3.5 rounded-2xl bg-white p-3 ring-1 transition-all duration-300 ${
        available ? "ring-cream-200 hover:ring-cream-300" : "ring-cream-200/60 bg-white/60"
      } ${flash ? "animate-flash" : ""}`}
    >
      <div
        className={`relative grid h-16 w-16 shrink-0 place-items-center rounded-2xl text-3xl transition ${
          available ? "bg-cream-100" : "bg-cream-100/60 grayscale opacity-50"
        }`}
        aria-hidden
      >
        {item.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.image} alt="" loading="lazy" className="h-full w-full rounded-2xl object-cover" />
        ) : (
          item.emoji
        )}
        {qtyInCart > 0 && (
          <span
            key={qtyInCart}
            className="absolute -right-1.5 -top-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-terra-700 px-1.5 text-xs font-bold text-white shadow animate-pop"
          >
            {qtyInCart}
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className={`font-serif text-[17px] font-semibold leading-tight ${available ? "text-espresso" : "text-espresso-500"}`}>
            {name}
          </h3>
          {tag && available && (
            <span className="rounded-full bg-terra-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-terra-700">
              {tag}
            </span>
          )}
        </div>
        <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-espresso-500">{itemDescription(item, lang)}</p>
        {item.allergens && item.allergens.length > 0 && (
          <p className="mt-1 text-[11px] font-medium text-espresso-700">
            {t("Contiene", "Contains")}: {item.allergens.map((a) => allergenLabel(a, lang)).join(", ")}
          </p>
        )}
        {item.allergens && item.allergens.length === 0 && (
          <p className="mt-1 text-[11px] font-medium text-basil-600">{t("Nessun allergene dichiarato", "No declared allergens")}</p>
        )}
        {allergensUnknown && (
          <p className="mt-1 text-[11px] font-semibold text-amber-800">
            {t("Allergeni da verificare con il personale", "Ask the staff about allergens")}
          </p>
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <span className={`text-sm font-bold tabular-nums ${available ? "text-espresso" : "text-espresso-500 line-through"}`}>
            {formatEuro(item.price)}
          </span>
          {!available && (
            <span className="inline-flex items-center gap-1 rounded-full bg-cream-200 px-2 py-0.5 text-[11px] font-semibold text-espresso-700 animate-fade-in">
              <Ban className="h-3 w-3" /> {t("Esaurito al momento", "Sold out for now")}
            </span>
          )}
          {available && left !== undefined && left <= 5 && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
              {left === 1 ? t("Ne resta 1", "Only 1 left") : t(`Ne restano ${left}`, `Only ${left} left`)}
            </span>
          )}
          {available && customizable && (
            <span className="text-[11px] font-medium text-terra-700">
              {item.customization === "gelato" ? t("Scegli i gusti", "Choose flavours") : t("Personalizzabile", "Customisable")}
            </span>
          )}
        </div>
      </div>

      <button
        type="button"
        disabled={!canAdd}
        onClick={() => onAdd(item)}
        aria-label={
          !available
            ? t(`${name} esaurito`, `${name} sold out`)
            : capped && !customizable
              ? t(`${name}: hai già preso tutti i pezzi rimasti`, `${name}: you already have all remaining pieces`)
              : t(`Aggiungi ${name}`, `Add ${name}`)
        }
        className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition-all duration-200 ${
          canAdd
            ? "bg-espresso text-cream shadow-md shadow-espresso/20 hover:bg-espresso-800 active:scale-90"
            : "cursor-not-allowed bg-cream-100 text-espresso-500"
        }`}
      >
        {!canAdd ? <Ban className="h-5 w-5" /> : customizable ? <ChevronRight className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
      </button>

      {customizable && available && (
        <button type="button" onClick={() => onAdd(item)} className="absolute inset-0 rounded-2xl" aria-hidden tabIndex={-1} />
      )}
    </article>
  );
}
