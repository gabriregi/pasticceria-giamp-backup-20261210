"use client";

import { AlertTriangle, ArrowLeft, ArrowRight, Ban, Check } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { PANNA_PRICE } from "@/data/menuData";
import { FLAVOR_EN, itemName } from "@/data/menuEn";
import { formatEuro } from "@/lib/format";
import { useLang } from "@/lib/i18n";
import { unitPriceFor } from "@/lib/shop";
import { useShop } from "@/context/ShopContext";
import type { CartLine, GelatoFormat, GelatoSize, MenuItem } from "@/lib/types";
import { QtyStepper } from "./controls";

const SIZES: GelatoSize[] = ["piccolo", "medio", "grande"];

export function GelatoBuilder({
  initialItem,
  isAvailable,
  onConfirm,
}: {
  initialItem: MenuItem;
  isAvailable: (id: string) => boolean;
  onConfirm: (line: Omit<CartLine, "lineId">) => void;
}) {
  const { lang, t } = useLang();
  const { menu, flavors: flavorList } = useShop();
  const gelatoItems = useMemo(() => menu.filter((i) => i.customization === "gelato" && !i.hidden), [menu]);
  const findItem = (format: GelatoFormat, size: GelatoSize) =>
    gelatoItems.find((i) => i.gelato?.format === format && i.gelato.size === size);

  const FORMATS: { id: GelatoFormat; label: string; emoji: string }[] = [
    { id: "cono", label: t("Cono", "Cone"), emoji: "🍦" },
    { id: "coppetta", label: t("Coppetta", "Cup"), emoji: "🍨" },
  ];
  const SIZE_LABEL: Record<GelatoFormat, Record<GelatoSize, string>> = {
    cono: { piccolo: t("Piccolo", "Small"), medio: t("Medio", "Medium"), grande: t("Grande", "Large") },
    coppetta: { piccolo: t("Piccola", "Small"), medio: t("Media", "Medium"), grande: t("Grande", "Large") },
  };

  const [step, setStep] = useState<1 | 2>(1);
  const [format, setFormat] = useState<GelatoFormat>(initialItem.gelato?.format ?? "cono");
  const [size, setSize] = useState<GelatoSize>(initialItem.gelato?.size ?? "piccolo");
  const [flavors, setFlavors] = useState<string[]>([]);
  const [panna, setPanna] = useState(false);
  const [qty, setQty] = useState(1);

  const item = findItem(format, size) ?? initialItem;
  const max = item.gelato?.maxFlavors ?? 2;
  const formatAvailable = isAvailable(item.id);
  const soldOutSelected = flavors.filter((f) => !isAvailable(f));
  // Names travel with the line, so a flavour added today shows up correctly in the cart and at the counter.
  const flavorNames = flavors.map((id) => flavorList.find((f) => f.id === id)?.name ?? id);
  const options = { flavors, flavorNames, ...(panna ? { panna: true } : {}) };
  const unitPrice = unitPriceFor(item, options);
  const canConfirm = formatAvailable && flavors.length > 0 && soldOutSelected.length === 0;

  const flavorName = (id: string) => (lang === "en" ? FLAVOR_EN[id]?.name : undefined) ?? flavorList.find((f) => f.id === id)?.name ?? id;
  const flavorNote = (id: string) => (lang === "en" ? FLAVOR_EN[id]?.note : undefined) ?? flavorList.find((f) => f.id === id)?.note ?? "";

  // Shrinking the size trims extra flavours (keeps the first picks).
  useEffect(() => {
    setFlavors((prev) => (prev.length > max ? prev.slice(0, max) : prev));
  }, [max]);

  const availableFlavors = useMemo(() => flavorList.filter((f) => isAvailable(f.id)).length, [isAvailable, flavorList]);

  const toggleFlavor = (id: string) => {
    setFlavors((prev) => {
      if (prev.includes(id)) return prev.filter((f) => f !== id);
      if (prev.length >= max) return [...prev.slice(1), id]; // replace oldest pick
      return [...prev, id];
    });
  };

  const confirm = () =>
    onConfirm({
      itemId: item.id,
      name: item.name,
      emoji: item.emoji,
      unitPrice,
      qty,
      options,
    });

  return (
    <div className="flex min-h-full flex-col">
      {/* Header + stepper */}
      <div className="px-5 pt-5">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-terra-700">{t("Gelateria artigianale", "Artisan gelato")}</p>
        <h2 className="mt-1 pr-10 font-serif text-2xl font-semibold leading-tight">{t("Componi il tuo gelato", "Build your gelato")}</h2>
        <div className="mt-4 flex items-center gap-2 text-xs font-semibold" aria-label={t(`Passo ${step} di 2`, `Step ${step} of 2`)}>
          {[
            { n: 1, label: t("Formato", "Format") },
            { n: 2, label: t("Gusti", "Flavours") },
          ].map(({ n, label }, i) => (
            <div key={n} className="flex flex-1 items-center gap-2">
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-full transition ${
                  step >= n ? "bg-espresso text-cream" : "bg-cream-200 text-espresso-500"
                }`}
              >
                {step > n ? <Check className="h-3.5 w-3.5" /> : n}
              </span>
              <span className={step >= n ? "text-espresso" : "text-espresso-500"}>{label}</span>
              {i === 0 && <span className={`h-0.5 flex-1 rounded-full ${step > 1 ? "bg-espresso" : "bg-cream-200"}`} />}
            </div>
          ))}
        </div>
      </div>

      {step === 1 ? (
        <div key="step1" className="space-y-6 px-5 py-6 animate-rise">
          <div role="radiogroup" aria-label={t("Formato", "Format")} className="grid grid-cols-2 gap-3">
            {FORMATS.map((f) => {
              const selected = f.id === format;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setFormat(f.id)}
                  className={`flex items-center justify-center gap-2 rounded-2xl py-4 text-base font-semibold transition-all active:scale-[0.97] ${
                    selected ? "bg-espresso text-cream shadow-lg shadow-espresso/20" : "bg-white ring-1 ring-cream-200"
                  }`}
                >
                  <span className="text-2xl" aria-hidden>
                    {f.emoji}
                  </span>
                  {f.label}
                </button>
              );
            })}
          </div>

          <fieldset>
            <legend className="mb-2.5 text-xs font-bold uppercase tracking-[0.12em] text-espresso-500">{t("Dimensione", "Size")}</legend>
            <div role="radiogroup" aria-label={t("Dimensione", "Size")} className="grid grid-cols-3 gap-2.5">
              {SIZES.map((s) => {
                const it = findItem(format, s);
                if (!it) return null;
                const selected = s === size;
                const ok = isAvailable(it.id);
                return (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={!ok}
                    onClick={() => setSize(s)}
                    className={`relative flex flex-col items-center rounded-2xl px-2 py-4 transition-all active:scale-[0.97] disabled:cursor-not-allowed ${
                      selected && ok
                        ? "bg-terra-50 ring-2 ring-terra"
                        : ok
                          ? "bg-white ring-1 ring-cream-200"
                          : "bg-cream-100/70 opacity-60 ring-1 ring-cream-200"
                    }`}
                  >
                    <span className="mb-1 leading-none" style={{ fontSize: s === "piccolo" ? 22 : s === "medio" ? 28 : 34 }} aria-hidden>
                      {it.emoji}
                    </span>
                    <span className="text-sm font-semibold">{SIZE_LABEL[format][s]}</span>
                    <span className="text-[11px] text-espresso-500">
                      {ok
                        ? t(`fino a ${it.gelato?.maxFlavors} gusti`, `up to ${it.gelato?.maxFlavors} flavours`)
                        : t("Esaurito", "Sold out")}
                    </span>
                    <span className="mt-1 text-sm font-bold tabular-nums">{formatEuro(it.price)}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>
      ) : (
        <div key="step2" className="space-y-5 px-5 py-6 animate-rise">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-sm font-semibold">
                {itemName(item, lang)} · {t(`scegli fino a ${max} gusti`, `choose up to ${max} flavours`)}
              </p>
              <p className="text-xs text-espresso-500">
                {t(`${availableFlavors} gusti disponibili ora in vetrina`, `${availableFlavors} flavours available now`)}
              </p>
            </div>
            <div className="flex gap-1" aria-label={t(`${flavors.length} di ${max} gusti scelti`, `${flavors.length} of ${max} flavours chosen`)}>
              {Array.from({ length: max }).map((_, i) => (
                <span
                  key={i}
                  className="h-3.5 w-3.5 rounded-full ring-1 ring-espresso/10 transition-colors"
                  style={{
                    background: flavors[i] ? flavorList.find((f) => f.id === flavors[i])?.swatch : "var(--color-cream-200)",
                  }}
                />
              ))}
            </div>
          </div>

          {soldOutSelected.length > 0 && (
            <div className="flex items-start gap-2 rounded-xl bg-cherry-100 p-3 text-sm text-cherry animate-fade-in" role="alert">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {t(
                  "Un gusto che avevi scelto è appena finito: sostituiscilo con un altro.",
                  "A flavour you picked just ran out: please choose another.",
                )}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5" role="group" aria-label={t("Gusti", "Flavours")}>
            {flavorList.map((f) => {
              const ok = isAvailable(f.id);
              const pos = flavors.indexOf(f.id);
              const selected = pos >= 0;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={selected}
                  disabled={!ok && !selected}
                  onClick={() => toggleFlavor(f.id)}
                  className={`relative flex items-center gap-2.5 rounded-2xl p-2.5 text-left transition-all active:scale-[0.97] disabled:cursor-not-allowed ${
                    selected && !ok
                      ? "bg-cherry-100 ring-2 ring-cherry"
                      : selected
                        ? "bg-terra-50 ring-2 ring-terra"
                        : ok
                          ? "bg-white ring-1 ring-cream-200"
                          : "bg-cream-100/60 ring-1 ring-cream-200"
                  }`}
                >
                  <span
                    className={`relative h-10 w-10 shrink-0 rounded-full shadow-inner ring-1 ring-espresso/10 ${ok ? "" : "grayscale opacity-40"}`}
                    style={{ background: `radial-gradient(circle at 35% 30%, #ffffff66, transparent 45%), ${f.swatch}` }}
                    aria-hidden
                  >
                    {selected && (
                      <span className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-espresso text-[11px] font-bold text-cream animate-pop">
                        {pos + 1}
                      </span>
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-[13px] font-semibold leading-tight ${ok ? "" : "text-espresso-500"}`}>{flavorName(f.id)}</span>
                    <span className={`block text-[11px] leading-tight ${ok ? "text-espresso-500" : "font-semibold text-cherry"}`}>
                      {ok ? flavorNote(f.id) : t("Esaurito al momento", "Sold out for now")}
                    </span>
                  </span>
                  {!ok && !selected && <Ban className="absolute right-2 top-2 h-3.5 w-3.5 text-espresso-500" />}
                </button>
              );
            })}
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-2xl bg-white p-3.5 ring-1 ring-cream-200">
            <span>
              <span className="block text-sm font-semibold">{t("Panna montata", "Whipped cream")}</span>
              <span className="block text-xs text-espresso-500">
                {t("Montata al momento", "Whipped to order")} · +{formatEuro(PANNA_PRICE)}
              </span>
            </span>
            <input type="checkbox" checked={panna} onChange={(e) => setPanna(e.target.checked)} className="peer sr-only" />
            <span
              className="relative h-7 w-12 rounded-full bg-cream-300 transition peer-checked:bg-terra-700 peer-focus-visible:ring-2 peer-focus-visible:ring-terra/50 after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5"
              aria-hidden
            />
          </label>
        </div>
      )}

      <div className="sticky bottom-0 mt-auto border-t border-cream-200 bg-cream/95 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        {step === 1 ? (
          <button
            type="button"
            disabled={!formatAvailable}
            onClick={() => setStep(2)}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-espresso font-semibold text-cream shadow-lg shadow-espresso/20 transition hover:bg-espresso-800 active:scale-[0.98] disabled:bg-cream-300 disabled:text-espresso-500"
          >
            {t("Avanti: scegli i gusti", "Next: choose flavours")} <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setStep(1)}
              aria-label={t("Torna al formato", "Back to format")}
              className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white ring-1 ring-cream-200 transition active:scale-95"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <QtyStepper value={qty} onChange={setQty} />
            <button
              type="button"
              disabled={!canConfirm}
              onClick={confirm}
              className="flex h-12 flex-1 items-center justify-between gap-2 rounded-full bg-terra-700 px-4 font-semibold text-white shadow-lg shadow-terra/30 transition hover:bg-terra-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-cream-300 disabled:text-espresso-500 disabled:shadow-none"
            >
              <span className="truncate">{flavors.length === 0 ? t("Scegli un gusto", "Pick a flavour") : t("Aggiungi", "Add")}</span>
              <span className="tabular-nums">{formatEuro(unitPrice * qty)}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
