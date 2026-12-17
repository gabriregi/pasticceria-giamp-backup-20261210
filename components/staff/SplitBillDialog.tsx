"use client";

import { Banknote, Check, Divide, ListChecks, Loader2, Minus, Plus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useShop } from "@/context/ShopContext";
import { MAX_SPLIT_PARTS } from "@/lib/commands";
import { describeOptions, formatEuro } from "@/lib/format";
import { nextShare, round2, tableDue, unpaidOrdersOf, unpaidQty } from "@/lib/shop";

type Mode = "romana" | "prodotti";

/**
 * "Dividi il conto" for one table: either in equal shares ("alla romana") or by picking what each person had
 * ("per prodotto"). Everything is saved on the server, so closing the dialog or the tablet loses nothing.
 */
export function SplitBillDialog({ tableId, onClose }: { tableId: string; onClose: () => void }) {
  const { state, payLines, setSplit, paySplitShare } = useShop();
  const split = state.splits?.[tableId];
  const due = tableDue(state, tableId);
  const orders = useMemo(() => unpaidOrdersOf(state.orders, tableId).sort((a, b) => a.createdAt - b.createdAt), [state.orders, tableId]);
  const sharesStarted = (split?.paid.length ?? 0) > 0;

  const [mode, setMode] = useState<Mode>(split ? "romana" : "prodotti");
  const [people, setPeople] = useState(split?.parts ?? 2);
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Table fully paid (from here or elsewhere): nothing left to split.
  useEffect(() => {
    if (orders.length === 0) onClose();
  }, [orders.length, onClose]);

  const act = async (fn: () => Promise<{ ok: boolean; message?: string }>) => {
    setBusy(true);
    setMessage(null);
    const res = await fn();
    setBusy(false);
    if (!res.ok) setMessage(res.message ?? "Operazione non riuscita");
    return res.ok;
  };

  // ── per prodotto ──
  const units = orders.flatMap((o) =>
    o.lines
      .map((l) => ({ order: o, line: l, left: unpaidQty(o, l.lineId), key: `${o.id}/${l.lineId}` }))
      .filter((u) => u.left > 0),
  );
  const pickedTotal = round2(units.reduce((s, u) => s + (picked[u.key] ?? 0) * u.line.unitPrice, 0));
  const pickedCount = Object.values(picked).reduce((s, n) => s + n, 0);
  const bump = (key: string, left: number, delta: number) =>
    setPicked((p) => ({ ...p, [key]: Math.max(0, Math.min(left, (p[key] ?? 0) + delta)) }));

  const payPicked = async () => {
    const items = units
      .filter((u) => (picked[u.key] ?? 0) > 0)
      .map((u) => ({ orderId: u.order.id, lineId: u.line.lineId, qty: picked[u.key] }));
    if (await act(() => payLines(tableId, items))) setPicked({});
  };

  // ── alla romana ──
  const share = split ? nextShare(state, tableId) : round2(due / people);
  const minPeople = Math.max(2, (split?.paid.length ?? 0) + 1);

  // Rendered in <body>: the orders column is sticky/scrollable and would trap the overlay under the header.
  return createPortal(
    <div className="fixed inset-0 z-[60] grid place-items-center bg-espresso/50 p-4 backdrop-blur-sm animate-fade-in" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="split-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-cream shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 p-6 pb-3">
          <div>
            <h2 id="split-title" className="font-serif text-2xl font-semibold">
              Dividi il conto · Tavolo {tableId}
            </h2>
            <p className="text-sm text-espresso-500">
              Ancora da pagare: <strong className="tabular-nums text-espresso">{formatEuro(due)}</strong>
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Chiudi" className="grid h-9 w-9 place-items-center rounded-full hover:bg-cream-200">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mx-6 grid grid-cols-2 gap-1 rounded-2xl bg-cream-200 p-1" role="tablist">
          {(
            [
              { id: "prodotti", label: "Per prodotto", icon: ListChecks },
              { id: "romana", label: "Alla romana", icon: Divide },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              onClick={() => {
                setMode(id);
                setMessage(null);
              }}
              className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition ${mode === id ? "bg-white shadow-sm" : "text-espresso-500"}`}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {mode === "prodotti" &&
            (sharesStarted ? (
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
                Il conto è già diviso alla romana e alcune quote sono state incassate: continua con «Alla romana».
              </p>
            ) : (
              <>
                <p className="mb-2 text-xs text-espresso-500">Tocca quello che paga questa persona, poi «Incassa». Ripeti per la persona successiva.</p>
                <ul className="divide-y divide-cream-200 rounded-2xl bg-white px-3 ring-1 ring-cream-200">
                  {units.map((u) => {
                    const n = picked[u.key] ?? 0;
                    const details = describeOptions(u.line).join(" · ");
                    const alreadyPaid = u.line.qty - u.left;
                    return (
                      <li key={u.key} className="flex items-center gap-2 py-2.5">
                        <button type="button" onClick={() => bump(u.key, u.left, 1)} className="min-w-0 flex-1 text-left">
                          <span className="block text-sm font-semibold">
                            {u.line.name} <span className="font-normal text-espresso-500">· {formatEuro(u.line.unitPrice)}</span>
                          </span>
                          <span className="block truncate text-xs text-espresso-500">
                            {details && `${details} · `}da pagare {u.left}
                            {alreadyPaid > 0 && ` (già pagati ${alreadyPaid})`} · n. {u.order.code}
                          </span>
                        </button>
                        <div className={`flex items-center rounded-xl ring-1 ${n > 0 ? "bg-terra-50 ring-terra" : "ring-cream-300"}`}>
                          <button type="button" onClick={() => bump(u.key, u.left, -1)} disabled={n === 0} aria-label={`Togli un ${u.line.name}`} className="grid h-9 w-9 place-items-center disabled:opacity-30">
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-7 text-center text-sm font-bold tabular-nums">{n}</span>
                          <button type="button" onClick={() => bump(u.key, u.left, 1)} disabled={n >= u.left} aria-label={`Aggiungi un ${u.line.name}`} className="grid h-9 w-9 place-items-center disabled:opacity-30">
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            ))}

          {mode === "romana" && (
            <div className="space-y-4">
              {!split ? (
                <>
                  <div className="flex items-center justify-between rounded-2xl bg-white p-4 ring-1 ring-cream-200">
                    <span className="text-sm font-semibold">Quante persone?</span>
                    <Stepper value={people} min={2} max={MAX_SPLIT_PARTS} onChange={setPeople} />
                  </div>
                  <p className="text-center text-sm text-espresso-500">
                    {people} quote da <strong className="font-serif text-2xl text-espresso tabular-nums">{formatEuro(share)}</strong>
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void act(() => setSplit(tableId, people))}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-espresso font-semibold text-cream disabled:opacity-60"
                  >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Divide className="h-4 w-4" />} Dividi in {people}
                  </button>
                </>
              ) : (
                <>
                  <div className="rounded-2xl bg-white p-4 text-center ring-1 ring-cream-200">
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-espresso-500">
                      Quota {split.paid.length + 1} di {split.parts}
                    </p>
                    <p className="mt-1 font-serif text-4xl font-semibold tabular-nums">{formatEuro(share)}</p>
                    {split.paid.length + 1 === split.parts && <p className="mt-1 text-xs text-espresso-500">Ultima quota: arrotondata al centesimo per chiudere il conto.</p>}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void act(() => paySplitShare(tableId))}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-basil font-semibold text-white shadow-md shadow-basil/30 hover:bg-basil-600 disabled:opacity-60"
                  >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Banknote className="h-5 w-5" />} Incassa quota · {formatEuro(share)}
                  </button>
                  {split.paid.length > 0 && (
                    <ul className="flex flex-wrap gap-2" aria-label="Quote incassate">
                      {split.paid.map((amount, i) => (
                        <li key={i} className="inline-flex items-center gap-1 rounded-full bg-basil-100 px-2.5 py-1 text-xs font-semibold text-basil-600">
                          <Check className="h-3 w-3" /> {i + 1}ª · {formatEuro(amount)}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="flex items-center justify-between gap-3 border-t border-cream-200 pt-3 text-sm">
                    <span className="text-espresso-500">Si è aggiunto qualcuno?</span>
                    <Stepper
                      value={split.parts}
                      min={minPeople}
                      max={MAX_SPLIT_PARTS}
                      onChange={(n) => void act(() => setSplit(tableId, n))}
                    />
                  </div>
                  {!sharesStarted && (
                    <button type="button" onClick={() => void act(() => setSplit(tableId, null))} className="text-xs font-semibold text-espresso-500 hover:text-espresso">
                      Annulla la divisione
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {message && (
            <p className="mt-3 text-sm font-semibold text-cherry" role="alert">
              {message}
            </p>
          )}
        </div>

        {mode === "prodotti" && !sharesStarted && (
          <div className="border-t border-cream-200 p-4">
            <button
              type="button"
              disabled={busy || pickedCount === 0}
              onClick={() => void payPicked()}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-basil font-semibold text-white shadow-md shadow-basil/30 hover:bg-basil-600 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Banknote className="h-5 w-5" />}
              {pickedCount === 0 ? "Scegli cosa paga" : `Incassa ${pickedCount} ${pickedCount === 1 ? "articolo" : "articoli"} · ${formatEuro(pickedTotal)}`}
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

function Stepper({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="flex items-center rounded-xl bg-white ring-1 ring-cream-300">
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Una persona in meno" className="grid h-10 w-10 place-items-center disabled:opacity-30">
        <Minus className="h-4 w-4" />
      </button>
      <span className="w-8 text-center font-bold tabular-nums">{value}</span>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Una persona in più" className="grid h-10 w-10 place-items-center disabled:opacity-30">
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
