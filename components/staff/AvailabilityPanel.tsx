"use client";

import { Check, Infinity as InfinityIcon, Minus, Plus, RotateCcw, Sunrise, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { STAFF_GROUPS } from "@/data/menuData";
import type { GelatoFlavor, MenuItem, StaffGroupId } from "@/lib/types";
import { FlavorManager } from "./FlavorManager";

export interface ToggleEntry {
  id: string;
  name: string;
  group: StaffGroupId;
  emoji?: string;
  swatch?: string;
  hidden?: boolean;
}

interface AvailabilityPanelProps {
  menu: MenuItem[];
  flavors: GelatoFlavor[];
  stock: Record<string, number>;
  isAvailable: (id: string) => boolean;
  flashIds: Set<string>;
  onToggle: (entry: ToggleEntry) => void;
  onSetStock: (id: string, qty: number | null) => void;
  onResetMorning: () => void;
}

export function AvailabilityPanel({ menu, flavors, stock, isAvailable, flashIds, onToggle, onSetStock, onResetMorning }: AvailabilityPanelProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [filter, setFilter] = useState<StaffGroupId | "tutti">("tutti");

  useEffect(() => {
    if (!confirmReset) return;
    const t = window.setTimeout(() => setConfirmReset(false), 3500);
    return () => window.clearTimeout(t);
  }, [confirmReset]);

  const entries = useMemo<ToggleEntry[]>(
    () => [
      ...menu.map((i) => ({ id: i.id, name: i.name, group: i.staffGroup, emoji: i.emoji, hidden: i.hidden })),
      ...flavors.map((f) => ({ id: f.id, name: f.name, group: "gelato" as const, swatch: f.swatch })),
    ],
    [menu, flavors],
  );

  const soldOut = useMemo(() => entries.filter((e) => !isAvailable(e.id)), [entries, isAvailable]);
  const visibleGroups = filter === "tutti" ? STAFF_GROUPS : STAFF_GROUPS.filter((g) => g.id === filter);

  return (
    <section aria-labelledby="disp-title" className="flex min-h-0 flex-col">
      {/* Panel header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="disp-title" className="font-serif text-2xl font-semibold">
            Disponibilità Banco
          </h2>
          <p className="text-sm text-espresso-500">
            Un tocco sulla scheda: esaurito o disponibile. Con «Scorta» imposti quanti pezzi restano: si scalano da soli a ogni ordine.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (confirmReset) {
              onResetMorning();
              setConfirmReset(false);
            } else {
              setConfirmReset(true);
            }
          }}
          className={`flex h-12 items-center gap-2 rounded-2xl px-4 text-sm font-semibold transition active:scale-[0.97] ${
            confirmReset
              ? "bg-terra text-white shadow-lg shadow-terra/30"
              : "bg-white text-espresso ring-1 ring-cream-300 hover:bg-cream-100"
          }`}
        >
          {confirmReset ? <RotateCcw className="h-4 w-4" /> : <Sunrise className="h-4 w-4" />}
          {confirmReset ? "Tocca di nuovo per confermare" : "Reset Mattina (Tutto Disponibile)"}
        </button>
      </div>

      {/* Sold-out summary */}
      <div className="mt-4 rounded-2xl bg-white p-3.5 ring-1 ring-cream-200">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-espresso-500">
            Esauriti ora{" "}
            <span className="ml-1 rounded-full bg-cherry-100 px-2 py-0.5 tabular-nums text-cherry">{soldOut.length}</span>
          </p>
          {soldOut.length > 0 && <p className="text-[11px] text-espresso-500">Tocca per rimettere disponibile</p>}
        </div>
        {soldOut.length === 0 ? (
          <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-basil-600">
            <Check className="h-4 w-4" /> Tutto disponibile in vetrina
          </p>
        ) : (
          <div className="mt-2.5 flex flex-wrap gap-2">
            {soldOut.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => {
                  // Sold out because the stock ran to zero: topping it up is the way to bring it back.
                  if (stock[e.id] !== undefined && stock[e.id] <= 0) onSetStock(e.id, null);
                  else onToggle(e);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-cherry-100 py-1.5 pl-2.5 pr-2 text-xs font-semibold text-cherry transition hover:bg-cherry/15 active:scale-95 animate-fade-in"
              >
                {e.name}
                <X className="h-3.5 w-3.5" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Group filter */}
      <div className="no-scrollbar -mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1" role="tablist" aria-label="Filtra per reparto">
        {[{ id: "tutti" as const, label: "Tutti" }, ...STAFF_GROUPS].map((g) => (
          <button
            key={g.id}
            type="button"
            role="tab"
            aria-selected={filter === g.id}
            onClick={() => setFilter(g.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition active:scale-95 ${
              filter === g.id ? "bg-espresso text-cream" : "bg-white text-espresso-700 ring-1 ring-cream-200"
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      {/* Groups */}
      <div className="mt-4 space-y-7">
        {visibleGroups.map((g) => {
          const groupEntries = entries.filter((e) => e.group === g.id);
          const okCount = groupEntries.filter((e) => isAvailable(e.id)).length;
          return (
            <div key={g.id}>
              <div className="mb-3 flex items-baseline justify-between gap-2">
                <h3 className="font-serif text-lg font-semibold">
                  {g.label} <span className="text-sm font-normal text-espresso-500">· {g.hint}</span>
                </h3>
                <span className="shrink-0 text-xs font-semibold tabular-nums text-espresso-500">
                  {okCount}/{groupEntries.length} disponibili
                </span>
              </div>
              {g.id === "gelato" && <FlavorManager />}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
                {groupEntries.map((e) => (
                  <div key={e.id} className="flex flex-col gap-1.5">
                    <AvailabilityCard entry={e} available={isAvailable(e.id)} flash={flashIds.has(e.id)} onToggle={onToggle} />
                    {!e.swatch && <StockControl entry={e} qty={stock[e.id]} onSet={onSetStock} />}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** "Scorta": how many pieces are left. Missing = unlimited. */
function StockControl({ entry, qty, onSet }: { entry: ToggleEntry; qty: number | undefined; onSet: (id: string, qty: number | null) => void }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const tracked = qty !== undefined;

  const commit = () => {
    const n = Number(draft);
    if (draft.trim() !== "" && Number.isInteger(n) && n >= 0 && n <= 999) onSet(entry.id, n);
    setEditing(false);
  };

  if (editing) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          commit();
        }}
        className="flex items-center gap-1.5 rounded-xl bg-white p-1.5 ring-1 ring-terra"
      >
        <input
          autoFocus
          type="number"
          inputMode="numeric"
          min={0}
          max={999}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-label={`Pezzi disponibili di ${entry.name}`}
          className="h-9 min-w-0 flex-1 rounded-lg bg-cream px-2 text-center text-sm font-bold tabular-nums focus:outline-none"
        />
        <button type="submit" aria-label="Conferma scorta" className="grid h-9 w-9 place-items-center rounded-lg bg-terra text-white">
          <Check className="h-4 w-4" />
        </button>
      </form>
    );
  }

  if (!tracked) {
    return (
      <button
        type="button"
        onClick={() => {
          setDraft("");
          setEditing(true);
        }}
        className="flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold text-espresso-500 ring-1 ring-cream-300 transition hover:bg-white"
      >
        <InfinityIcon className="h-3.5 w-3.5" /> Scorta illimitata · imposta
      </button>
    );
  }

  return (
    <div className={`flex h-9 items-center rounded-xl bg-white ring-1 ${qty <= 0 ? "ring-cherry/50" : qty <= 3 ? "ring-amber-400" : "ring-cream-300"}`}>
      <button
        type="button"
        onClick={() => onSet(entry.id, Math.max(0, qty - 1))}
        aria-label={`Un pezzo in meno di ${entry.name}`}
        className="grid h-9 w-9 place-items-center rounded-l-xl text-espresso hover:bg-cream-100"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => {
          setDraft(String(qty));
          setEditing(true);
        }}
        className="flex-1 text-center text-xs font-bold tabular-nums"
        aria-label={`Scorta di ${entry.name}: ${qty}. Tocca per modificare`}
      >
        {qty <= 0 ? "Finito" : `Ne restano ${qty}`}
      </button>
      <button
        type="button"
        onClick={() => onSet(entry.id, qty + 1)}
        aria-label={`Un pezzo in più di ${entry.name}`}
        className="grid h-9 w-9 place-items-center text-espresso hover:bg-cream-100"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onSet(entry.id, null)}
        aria-label={`Togli il limite di scorta a ${entry.name}`}
        title="Scorta illimitata"
        className="grid h-9 w-9 place-items-center rounded-r-xl text-espresso-500 hover:bg-cream-100"
      >
        <InfinityIcon className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function AvailabilityCard({
  entry,
  available,
  flash,
  onToggle,
}: {
  entry: ToggleEntry;
  available: boolean;
  flash: boolean;
  onToggle: (e: ToggleEntry) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={available}
      aria-label={`${entry.name}: ${available ? "disponibile" : "esaurito"}. Tocca per cambiare.`}
      onClick={() => onToggle(entry)}
      className={`group relative flex min-h-[104px] select-none flex-col justify-between overflow-hidden rounded-2xl border-2 p-3.5 text-left transition-all duration-200 active:scale-[0.96] ${
        available
          ? "border-basil/50 bg-white shadow-sm hover:border-basil"
          : "border-cherry/40 bg-cherry-100/70 hover:border-cherry/70"
      } ${flash ? "animate-flash" : ""}`}
    >
      <span className={`absolute inset-y-0 left-0 w-1.5 transition-colors ${available ? "bg-basil" : "bg-cherry"}`} aria-hidden />
      <div className="flex items-start justify-between gap-2 pl-1">
        {entry.swatch ? (
          <span
            className={`h-9 w-9 shrink-0 rounded-full ring-1 ring-espresso/10 transition ${available ? "" : "opacity-40 grayscale"}`}
            style={{ background: `radial-gradient(circle at 35% 30%, #ffffff66, transparent 45%), ${entry.swatch}` }}
            aria-hidden
          />
        ) : (
          <span className={`text-3xl leading-none transition ${available ? "" : "opacity-40 grayscale"}`} aria-hidden>
            {entry.emoji}
          </span>
        )}
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-white transition-colors ${
            available ? "bg-basil-600" : "bg-cherry"
          }`}
        >
          {available ? <Check className="h-3 w-3" strokeWidth={3} /> : <X className="h-3 w-3" strokeWidth={3} />}
          {available ? "On" : "Off"}
        </span>
      </div>
      <div className="pl-1">
        <p
          className={`text-[15px] font-semibold leading-tight ${
            available ? "text-espresso" : "text-espresso-500 line-through decoration-cherry/50"
          }`}
        >
          {entry.name}
          {entry.hidden && <span className="ml-1.5 rounded bg-cream-200 px-1.5 py-0.5 align-middle text-[10px] font-bold uppercase text-espresso-700 no-underline">nascosto</span>}
        </p>
        <p className={`mt-0.5 text-xs font-semibold ${available ? "text-basil-600" : "text-cherry"}`}>
          {available ? "Disponibile" : "Esaurito"}
        </p>
      </div>
    </button>
  );
}
