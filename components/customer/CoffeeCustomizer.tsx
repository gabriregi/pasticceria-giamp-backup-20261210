"use client";

import { Ban } from "lucide-react";
import { useState } from "react";
import { MILK_OPTIONS, SUGAR_OPTIONS, TEMPERATURE_OPTIONS, PLANT_MILK_SURCHARGE } from "@/data/menuData";
import { itemDescription, itemName, optionLabel } from "@/data/menuEn";
import { formatEuro } from "@/lib/format";
import { useLang } from "@/lib/i18n";
import { unitPriceFor } from "@/lib/shop";
import type { CartLine, MenuItem, MilkType } from "@/lib/types";
import { PillGroup, QtyStepper } from "./controls";

const isPlant = (m: MilkType) => m === "Soia" || m === "Avena";

export function CoffeeCustomizer({
  item,
  available,
  onConfirm,
}: {
  item: MenuItem;
  available: boolean;
  onConfirm: (line: Omit<CartLine, "lineId">) => void;
}) {
  const { lang, t } = useLang();
  const [milk, setMilk] = useState<MilkType>("Normale");
  const [sugar, setSugar] = useState(SUGAR_OPTIONS[0]);
  const [temperature, setTemperature] = useState(TEMPERATURE_OPTIONS[0]);
  const [qty, setQty] = useState(1);

  const options = {
    ...(item.hasMilk ? { milk } : {}),
    sugar,
    temperature,
  };
  const unitPrice = unitPriceFor(item, options);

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
      <div className="px-5 pb-2 pt-5">
        <div className="flex items-center gap-4 pr-10">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-cream-100 text-4xl" aria-hidden>
            {item.emoji}
          </div>
          <div>
            <h2 className="font-serif text-2xl font-semibold leading-tight">{itemName(item, lang)}</h2>
            <p className="text-sm font-bold tabular-nums text-terra-700">{formatEuro(item.price)}</p>
          </div>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-espresso-500">{itemDescription(item, lang)}</p>
      </div>

      <div className="space-y-6 px-5 py-5">
        {item.hasMilk && (
          <PillGroup
            label={t("Latte", "Milk")}
            options={MILK_OPTIONS}
            value={milk}
            onChange={setMilk}
            format={(m) => optionLabel(m, lang)}
            hint={(m) =>
              isPlant(m) ? <span className="ml-1 text-xs font-medium opacity-70">+{formatEuro(PLANT_MILK_SURCHARGE)}</span> : null
            }
          />
        )}
        <PillGroup label={t("Zucchero", "Sugar")} options={SUGAR_OPTIONS} value={sugar} onChange={setSugar} format={(o) => optionLabel(o, lang)} />
        <PillGroup
          label={t("Temperatura", "Temperature")}
          options={TEMPERATURE_OPTIONS}
          value={temperature}
          onChange={setTemperature}
          format={(o) => optionLabel(o, lang)}
        />
      </div>

      <div className="sticky bottom-0 mt-auto border-t border-cream-200 bg-cream/95 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        {!available && (
          <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-cherry">
            <Ban className="h-4 w-4" /> {t("Appena esaurito al banco", "Just sold out at the counter")}
          </p>
        )}
        <div className="flex items-center gap-3">
          <QtyStepper value={qty} onChange={setQty} />
          <button
            type="button"
            disabled={!available}
            onClick={confirm}
            className="flex h-12 flex-1 items-center justify-between rounded-full bg-terra-700 px-5 font-semibold text-white shadow-lg shadow-terra/30 transition hover:bg-terra-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-cream-300 disabled:text-espresso-500 disabled:shadow-none"
          >
            <span>{t("Aggiungi", "Add")}</span>
            <span className="tabular-nums">{formatEuro(unitPrice * qty)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
