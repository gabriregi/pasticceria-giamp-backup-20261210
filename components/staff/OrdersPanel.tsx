"use client";

import {
  Archive,
  ArchiveRestore,
  Ban,
  Banknote,
  BellRing,
  CheckCheck,
  ChefHat,
  Clock,
  Divide,
  Inbox,
  MessageSquareText,
  Printer,
  Search,
  Undo2,
  X,
} from "lucide-react";
import { useState } from "react";
import { useNow } from "@/components/ui/hooks";
import { describeOptions, formatEuro, formatTime, STATUS_LABEL, timeAgo } from "@/lib/format";
import { printOrder } from "@/lib/print";
import { paidValue, round2, tableDue } from "@/lib/shop";
import type { Order, OrderStatus, StaffCall, TableSplit } from "@/lib/types";
import { SplitBillDialog } from "./SplitBillDialog";

interface OrdersPanelProps {
  orders: Order[];
  calls: StaffCall[];
  /** Open "alla romana" splits, by table. */
  splits?: Record<string, TableSplit>;
  highlightIds: Set<string>;
  onAdvance: (id: string) => void;
  onSetStatus: (id: string, status: OrderStatus) => void;
  onArchive: () => void;
  onUnarchive: (id: string) => void;
  onSetPaid: (ids: string[], paid: boolean) => void;
  onCancel: (id: string, reason?: string) => void;
  onResolveCall: (id: string) => void;
}

type View = "attive" | "consegnate" | "cassa" | "archiviate";

const EMPTY: Record<View, { title: string; body: string }> = {
  attive: {
    title: "Nessuna comanda in attesa",
    body: "Le nuove comande dai tavoli compariranno qui all'istante, con un avviso sonoro.",
  },
  consegnate: { title: "Nessuna comanda consegnata", body: "Qui trovi lo storico delle ultime consegne." },
  cassa: { title: "Nessun tavolo da incassare", body: "Quando un tavolo ordina, compare qui finché non viene segnato come pagato." },
  archiviate: { title: "Nessuna comanda archiviata", body: "Le comande archiviate o annullate finiscono qui." },
};

const CANCEL_REASONS = ["Prodotto finito", "Richiesto dal cliente", "Errore di ordine"];

const LATE_MIN = 8;
const VERY_LATE_MIN = 15;

export function OrdersPanel({
  orders,
  calls,
  splits,
  highlightIds,
  onAdvance,
  onSetStatus,
  onArchive,
  onUnarchive,
  onSetPaid,
  onCancel,
  onResolveCall,
}: OrdersPanelProps) {
  const [view, setView] = useState<View>("attive");
  const [query, setQuery] = useState("");
  const [splitTable, setSplitTable] = useState<string | null>(null);
  const now = useNow(15000);

  const q = query.trim();
  const match = (o: Order) => !q || o.tableId === q || o.code === q.padStart(3, "0");

  const live = orders.filter((o) => !o.archived && o.status !== "annullato" && match(o));
  const active = live.filter((o) => o.status !== "consegnato").sort((a, b) => a.createdAt - b.createdAt);
  const delivered = live.filter((o) => o.status === "consegnato").sort((a, b) => b.updatedAt - a.updatedAt);
  const archived = orders.filter((o) => (o.archived || o.status === "annullato") && match(o)).sort((a, b) => b.updatedAt - a.updatedAt);

  // "Da pagare in cassa": every live order not yet paid, grouped by table (oldest table first).
  const unpaid = live.filter((o) => !o.paid).sort((a, b) => a.createdAt - b.createdAt);
  const unpaidByTable = new Map<string, Order[]>();
  for (const o of unpaid) unpaidByTable.set(o.tableId, [...(unpaidByTable.get(o.tableId) ?? []), o]);
  const tablesToPay = [...unpaidByTable.entries()];

  const archivable = delivered.filter((o) => o.paid).length;
  const deliveredUnpaid = delivered.length - archivable;

  const list = view === "attive" ? active : view === "consegnate" ? delivered : archived;
  const isEmpty = view === "cassa" ? tablesToPay.length === 0 : list.length === 0;
  const openCalls = calls.filter((c) => !c.done).sort((a, b) => a.at - b.at);

  const tabs = [
    { id: "attive", label: "Da servire", n: active.length, badge: "bg-terra text-white" },
    { id: "consegnate", label: "Consegnate", n: delivered.length, badge: "bg-basil text-white" },
    { id: "cassa", label: "Da pagare in cassa", n: tablesToPay.length, badge: "bg-amber-500 text-white" },
    { id: "archiviate", label: "Archiviate", n: archived.length, badge: "bg-espresso-500 text-white" },
  ] as const;

  return (
    <section aria-labelledby="comande-title" className="flex min-h-0 flex-col">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 id="comande-title" className="font-serif text-2xl font-semibold">
            Comande ai Tavoli
          </h2>
          <p className="text-sm text-espresso-500">In ordine di arrivo · le più vecchie in alto</p>
        </div>
        {view === "consegnate" && archivable > 0 && (
          <button
            type="button"
            onClick={onArchive}
            className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-espresso-500 ring-1 ring-cream-300 transition hover:bg-cream-100"
          >
            <Archive className="h-3.5 w-3.5" /> Archivia pagate ({archivable})
          </button>
        )}
      </div>

      {openCalls.length > 0 && (
        <ul className="mt-3 space-y-2" aria-label="Richieste dai tavoli">
          {openCalls.map((c) => (
            <li
              key={c.id}
              className="flex items-center gap-3 rounded-2xl bg-terra-100 p-3 ring-1 ring-terra/40 animate-new-order"
            >
              <BellRing className="h-5 w-5 shrink-0 text-terra-700" />
              <p className="flex-1 text-sm font-semibold text-terra-700">
                Tavolo {c.tableId} · {c.kind === "conto" ? "chiede il conto" : "chiama il cameriere"}
                <span className="ml-2 text-xs font-medium opacity-80">{timeAgo(c.at, now)}</span>
              </p>
              <button
                type="button"
                onClick={() => onResolveCall(c.id)}
                className="rounded-xl bg-terra px-3 py-2 text-xs font-bold text-white active:scale-95"
              >
                Fatto
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="relative mt-4">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-espresso-400" />
        <input
          type="search"
          inputMode="numeric"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cerca tavolo o n. comanda"
          aria-label="Cerca per tavolo o numero comanda"
          className="h-11 w-full rounded-2xl bg-white pl-10 pr-10 text-sm ring-1 ring-cream-300 placeholder:text-espresso-500 focus:outline-none focus:ring-2 focus:ring-terra"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Cancella ricerca"
            className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-espresso-500 hover:bg-cream-100"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-1 rounded-2xl bg-cream-200/70 p-1" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={view === t.id}
            onClick={() => setView(t.id)}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
              view === t.id ? "bg-white text-espresso shadow-sm" : "text-espresso-500"
            }`}
          >
            {t.label}
            <span className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${view === t.id ? t.badge : "bg-cream-300/70"}`}>
              {t.n}
            </span>
          </button>
        ))}
      </div>

      {view === "consegnate" && deliveredUnpaid > 0 && (
        <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
          {deliveredUnpaid} {deliveredUnpaid === 1 ? "comanda consegnata non è ancora pagata" : "comande consegnate non sono ancora pagate"}:
          restano in “Da pagare in cassa” e non vengono archiviate.
        </p>
      )}

      <div className="mt-4 space-y-3">
        {isEmpty ? (
          <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-cream-300 px-6 py-14 text-center">
            <Inbox className="h-9 w-9 text-espresso-400" />
            <p className="mt-3 font-serif text-lg font-semibold">{q ? "Nessun risultato" : EMPTY[view].title}</p>
            <p className="mt-1 max-w-xs text-sm text-espresso-500">
              {q ? `Nessuna comanda per “${q}” in questa scheda.` : EMPTY[view].body}
            </p>
          </div>
        ) : view === "cassa" ? (
          tablesToPay.map(([tableId, tableOrders]) => (
            <UnpaidTableCard
              key={tableId}
              tableId={tableId}
              orders={tableOrders}
              split={splits?.[tableId]}
              now={now}
              onSetPaid={onSetPaid}
              onSplit={() => setSplitTable(tableId)}
            />
          ))
        ) : (
          list.map((o) => (
            <OrderCard
              key={o.id}
              order={o}
              now={now}
              highlight={highlightIds.has(o.id)}
              onAdvance={onAdvance}
              onSetStatus={onSetStatus}
              onSetPaid={onSetPaid}
              onCancel={onCancel}
              onUnarchive={onUnarchive}
            />
          ))
        )}
      </div>
      {splitTable && <SplitBillDialog tableId={splitTable} onClose={() => setSplitTable(null)} />}
    </section>
  );
}

const PREV_STATUS: Record<OrderStatus, OrderStatus | null> = {
  inviato: null,
  in_preparazione: "inviato",
  consegnato: "in_preparazione",
  annullato: null,
};

const statusBadge = (s: OrderStatus) =>
  s === "inviato"
    ? "bg-terra-100 text-terra-700"
    : s === "in_preparazione"
      ? "bg-amber-100 text-amber-800"
      : s === "consegnato"
        ? "bg-basil-100 text-basil-600"
        : "bg-cream-200 text-espresso-700";

function OrderLines({ order }: { order: Order }) {
  return (
    <ul className="space-y-1.5">
      {order.lines.map((l) => {
        const details = describeOptions(l);
        return (
          <li key={l.lineId} className="flex gap-2.5 text-[15px]">
            <span className="w-7 shrink-0 text-right font-bold tabular-nums text-terra-600">{l.qty}×</span>
            <span className="min-w-0">
              <span className="font-semibold">{l.name}</span>
              {details.length > 0 && (
                <span className="block text-[13px] font-medium leading-snug text-espresso-500">{details.join(" · ")}</span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function UnpaidTableCard({
  tableId,
  orders,
  split,
  now,
  onSetPaid,
  onSplit,
}: {
  tableId: string;
  orders: Order[];
  split?: TableSplit;
  now: number;
  onSetPaid: (ids: string[], paid: boolean) => void;
  onSplit: () => void;
}) {
  // Net of pieces already paid "per prodotto" and of "alla romana" shares.
  const total = tableDue({ orders, splits: split ? { [tableId]: split } : undefined }, tableId);
  const partial = round2(orders.reduce((s, o) => s + paidValue(o), 0) + (split?.paid.reduce((s, x) => s + x, 0) ?? 0));
  const oldest = orders[0].createdAt;

  return (
    <article className="relative overflow-hidden rounded-3xl border-l-[6px] border-amber-500 bg-white shadow-sm ring-1 ring-cream-200 animate-rise">
      <header className="flex items-start gap-3 p-4 pb-3">
        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-espresso text-cream">
          <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-cream/60">Tav.</span>
          <span className="-mt-1 font-serif text-2xl font-semibold leading-none">{tableId}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {orders.length} {orders.length === 1 ? "comanda" : "comande"} da incassare
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-espresso-500">
            <Clock className="h-3.5 w-3.5" />
            dalle {formatTime(oldest)} · {timeAgo(oldest, now)}
          </p>
        </div>
        <div className="text-right">
          <p className="font-serif text-xl font-semibold tabular-nums">{formatEuro(total)}</p>
          <p className="text-[11px] text-espresso-500">{partial > 0 ? `già incassati ${formatEuro(partial)}` : "totale tavolo"}</p>
        </div>
      </header>

      <div className="mx-4 space-y-3 border-t border-dashed border-cream-300 py-3">
        {orders.map((o) => (
          <div key={o.id}>
            <p className="mb-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-espresso-500">
              Comanda n. {o.code} · {formatTime(o.createdAt)}
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusBadge(o.status)}`}>{STATUS_LABEL[o.status]}</span>
              <span className="ml-auto tabular-nums">{formatEuro(o.total)}</span>
            </p>
            <OrderLines order={o} />
            {orders.length > 1 && !split?.paid.length && (
              <button
                type="button"
                onClick={() => onSetPaid([o.id], true)}
                className="mt-1.5 text-xs font-semibold text-basil-600 underline-offset-2 hover:underline"
              >
                Incassa solo questa ({formatEuro(round2(o.total - paidValue(o)))})
              </button>
            )}
          </div>
        ))}
      </div>

      <footer className="space-y-2 px-4 pb-4">
        {split && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 ring-1 ring-amber-200">
            Diviso alla romana in {split.parts}: incassate {split.paid.length} quote
          </p>
        )}
        <button
          type="button"
          onClick={onSplit}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-white text-sm font-semibold ring-1 ring-cream-300 transition hover:bg-cream-100 active:scale-[0.98]"
        >
          <Divide className="h-4 w-4" /> {split ? "Continua a dividere" : "Dividi il conto"}
        </button>
        <button
          type="button"
          onClick={() => onSetPaid(orders.map((o) => o.id), true)}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-basil text-[15px] font-semibold text-white shadow-md shadow-basil/30 transition hover:bg-basil-600 active:scale-[0.98]"
        >
          <Banknote className="h-5 w-5" /> {orders.length > 1 ? "Tutto pagato" : "Pagato"} · {formatEuro(total)}
        </button>
      </footer>
    </article>
  );
}

function OrderCard({
  order,
  now,
  highlight,
  onAdvance,
  onSetStatus,
  onSetPaid,
  onCancel,
  onUnarchive,
}: {
  order: Order;
  now: number;
  highlight: boolean;
  onAdvance: (id: string) => void;
  onSetStatus: (id: string, status: OrderStatus) => void;
  onSetPaid: (ids: string[], paid: boolean) => void;
  onCancel: (id: string, reason?: string) => void;
  onUnarchive: (id: string) => void;
}) {
  const [cancelling, setCancelling] = useState(false);
  const cancelled = order.status === "annullato";
  const readOnly = !!order.archived || cancelled;
  const ageMin = (now - order.createdAt) / 60000;
  const waiting = order.status === "inviato" || order.status === "in_preparazione";
  const late = waiting && ageMin >= LATE_MIN;
  const veryLate = waiting && ageMin >= VERY_LATE_MIN;
  const prev = PREV_STATUS[order.status];
  const itemsCount = order.lines.reduce((s, l) => s + l.qty, 0);

  const accent = cancelled
    ? "border-espresso-400"
    : order.status === "inviato"
      ? "border-terra"
      : order.status === "in_preparazione"
        ? "border-amber-500"
        : "border-basil";

  return (
    <article
      className={`relative overflow-hidden rounded-3xl border-l-[6px] shadow-sm ring-1 transition-all duration-300 animate-rise ${accent} ${
        veryLate ? "bg-cherry-100/50 ring-cherry/50" : "bg-white ring-cream-200"
      } ${highlight ? "ring-2 ring-terra animate-new-order" : ""} ${order.status === "consegnato" || cancelled ? "opacity-80" : ""}`}
    >
      <header className="flex items-start gap-3 p-4 pb-3">
        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-espresso text-cream">
          <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-cream/60">Tav.</span>
          <span className="-mt-1 font-serif text-2xl font-semibold leading-none">{order.tableId}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">Comanda n. {order.code}</p>
            {highlight && (
              <span className="rounded-full bg-terra px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Nuova</span>
            )}
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${statusBadge(order.status)}`}>{STATUS_LABEL[order.status]}</span>
            {!cancelled && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  order.paid ? "bg-basil-100 text-basil-600" : "bg-amber-100 text-amber-800"
                }`}
              >
                {order.paid ? "Pagato" : "Da pagare"}
              </span>
            )}
          </div>
          <p className={`mt-0.5 flex items-center gap-1 text-xs ${veryLate ? "font-bold text-cherry" : late ? "font-semibold text-cherry" : "text-espresso-500"}`}>
            <Clock className="h-3.5 w-3.5" />
            {formatTime(order.createdAt)} · {timeAgo(order.createdAt, now)}
            {veryLate ? " · in ritardo!" : late ? " · in attesa da un po'" : ""}
          </p>
        </div>
        <div className="text-right">
          <p className={`font-serif text-xl font-semibold tabular-nums ${cancelled ? "line-through" : ""}`}>{formatEuro(order.total)}</p>
          <p className="text-[11px] text-espresso-500">
            {itemsCount} {itemsCount === 1 ? "pezzo" : "pezzi"}
            {!cancelled && (order.paid ? ` · pagato alle ${formatTime(order.paidAt ?? order.updatedAt)}` : " · paga in cassa")}
          </p>
        </div>
      </header>

      <div className="mx-4 border-t border-dashed border-cream-300 py-3">
        <OrderLines order={order} />
      </div>

      {order.note && (
        <p className="mx-4 mb-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
          <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="italic">{order.note}</span>
        </p>
      )}

      {cancelled && (
        <p className="mx-4 mb-3 flex items-start gap-2 rounded-xl bg-cream-200 px-3 py-2 text-sm text-espresso-700">
          <Ban className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Annullata {order.cancelledBy === "cliente" ? "dal cliente" : "dal banco"}
            {order.cancelReason ? ` · ${order.cancelReason}` : ""}
          </span>
        </p>
      )}

      {!readOnly && (
        <div className="flex items-center gap-2 px-4 pb-3">
          {prev && (
            <button
              type="button"
              onClick={() => onSetStatus(order.id, prev)}
              aria-label="Riporta allo stato precedente"
              title="Annulla ultimo passaggio"
              className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-espresso-500 ring-1 ring-cream-300 transition hover:bg-cream-100 active:scale-95"
            >
              <Undo2 className="h-4 w-4" />
            </button>
          )}
          {order.status === "inviato" && (
            <button
              type="button"
              onClick={() => onAdvance(order.id)}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-terra text-[15px] font-semibold text-white shadow-md shadow-terra/30 transition hover:bg-terra-600 active:scale-[0.98]"
            >
              <ChefHat className="h-5 w-5" /> Accetta · In preparazione
            </button>
          )}
          {order.status === "in_preparazione" && (
            <button
              type="button"
              onClick={() => onAdvance(order.id)}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-basil text-[15px] font-semibold text-white shadow-md shadow-basil/30 transition hover:bg-basil-600 active:scale-[0.98]"
            >
              <CheckCheck className="h-5 w-5" /> Consegnato al tavolo
            </button>
          )}
          {order.status === "consegnato" && (
            <p className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-basil-100 text-sm font-semibold text-basil-600">
              <CheckCheck className="h-4 w-4" /> Consegnato alle {formatTime(order.updatedAt)}
            </p>
          )}
        </div>
      )}

      {cancelling ? (
        <div className="mx-4 mb-4 rounded-2xl bg-cherry-100 p-3" role="group" aria-label="Motivo dell'annullamento">
          <p className="text-sm font-semibold text-cherry">Perché annulli la comanda?</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {CANCEL_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  onCancel(order.id, r);
                  setCancelling(false);
                }}
                className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-cherry ring-1 ring-cherry/30 active:scale-95"
              >
                {r}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCancelling(false)}
              className="rounded-full px-3 py-1.5 text-xs font-semibold text-espresso-700 hover:bg-white/60"
            >
              Indietro
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 pb-4 text-xs font-semibold text-espresso-500">
          <button type="button" onClick={() => printOrder(order)} className="flex items-center gap-1 hover:text-espresso">
            <Printer className="h-3.5 w-3.5" /> Stampa
          </button>
          {!cancelled && !order.paid && !readOnly && (
            <button type="button" onClick={() => onSetPaid([order.id], true)} className="flex items-center gap-1 text-basil-600 hover:underline">
              <Banknote className="h-3.5 w-3.5" /> Segna pagata
            </button>
          )}
          {!cancelled && order.paid && (
            <button type="button" onClick={() => onSetPaid([order.id], false)} className="flex items-center gap-1 hover:text-espresso">
              <Undo2 className="h-3.5 w-3.5" /> Riapri pagamento
            </button>
          )}
          {order.archived && !cancelled && (
            <button type="button" onClick={() => onUnarchive(order.id)} className="flex items-center gap-1 hover:text-espresso">
              <ArchiveRestore className="h-3.5 w-3.5" /> Ripristina
            </button>
          )}
          {!cancelled && !order.paid && !readOnly && (
            <button type="button" onClick={() => setCancelling(true)} className="ml-auto flex items-center gap-1 text-cherry hover:underline">
              <Ban className="h-3.5 w-3.5" /> Annulla comanda
            </button>
          )}
        </div>
      )}
    </article>
  );
}
