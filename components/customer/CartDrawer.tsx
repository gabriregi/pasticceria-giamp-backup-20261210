"use client";

import { AlertTriangle, Loader2, ShoppingBag, Trash2, Wallet } from "lucide-react";
import { describeOptions, formatEuro, lineTotal, linesTotal } from "@/lib/format";
import { useLang } from "@/lib/i18n";
import type { CartLine } from "@/lib/types";
import { QtyStepper } from "./controls";

interface CartDrawerProps {
  tableId: string;
  lines: CartLine[];
  unavailable: Set<string>;
  note: string;
  onNoteChange: (v: string) => void;
  onQty: (lineId: string, qty: number) => void;
  onRemoveUnavailable: () => void;
  onSubmit: () => void;
  submitting: boolean;
  /** Explains why ordering is currently disabled (e.g. no QR code scanned). */
  blockedReason?: string;
}

export function CartDrawer({
  tableId,
  lines,
  unavailable,
  note,
  onNoteChange,
  onQty,
  onRemoveUnavailable,
  onSubmit,
  submitting,
  blockedReason,
}: CartDrawerProps) {
  const { lang, t } = useLang();
  const total = linesTotal(lines);
  const blocked = unavailable.size > 0;

  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-center px-8 pb-12 pt-10 text-center">
        <div className="grid h-16 w-16 place-items-center rounded-full bg-cream-100">
          <ShoppingBag className="h-7 w-7 text-espresso-500" />
        </div>
        <h2 className="mt-4 font-serif text-xl font-semibold">{t("Il tuo ordine è vuoto", "Your order is empty")}</h2>
        <p className="mt-1 text-sm text-espresso-500">
          {t("Aggiungi un caffè, una brioche o un gelato dal menu.", "Add a coffee, a pastry or a gelato from the menu.")}
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col">
      <div className="px-5 pt-5">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-terra-700">
          {t("Tavolo", "Table")} {tableId}
        </p>
        <h2 className="mt-1 font-serif text-2xl font-semibold">{t("Il tuo ordine", "Your order")}</h2>
      </div>

      {blocked && (
        <div className="mx-5 mt-4 flex items-start gap-2.5 rounded-2xl bg-cherry-100 p-3.5 text-sm text-cherry animate-fade-in" role="alert">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1">
            <p className="font-semibold">
              {unavailable.size === 1
                ? t("Un articolo è appena terminato", "One item just ran out")
                : t(`${unavailable.size} articoli sono appena terminati`, `${unavailable.size} items just ran out`)}
            </p>
            <p className="text-cherry/80">{t("Rimuovili per poter inviare l'ordine.", "Remove them to be able to send your order.")}</p>
          </div>
          <button
            type="button"
            onClick={onRemoveUnavailable}
            className="shrink-0 rounded-full bg-cherry px-3 py-1.5 text-xs font-semibold text-white active:scale-95"
          >
            {t("Rimuovi", "Remove")}
          </button>
        </div>
      )}

      <ul className="divide-y divide-cream-200 px-5 pt-2">
        {lines.map((line) => {
          const out = unavailable.has(line.lineId);
          const details = describeOptions(line, lang);
          return (
            <li key={line.lineId} className={`flex gap-3 py-4 transition ${out ? "opacity-90" : ""}`}>
              <div
                className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl text-2xl ${out ? "bg-cherry-100 grayscale" : "bg-cream-100"}`}
                aria-hidden
              >
                {line.emoji}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className={`font-semibold leading-tight ${out ? "text-espresso-500 line-through" : ""}`}>{line.name}</p>
                  <p className="shrink-0 text-sm font-bold tabular-nums">{formatEuro(lineTotal(line))}</p>
                </div>
                {details.length > 0 && <p className="mt-0.5 text-[13px] leading-snug text-espresso-500">{details.join(" · ")}</p>}
                {out && (
                  <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-cherry-100 px-2 py-0.5 text-[11px] font-semibold text-cherry">
                    <AlertTriangle className="h-3 w-3" /> {t("Esaurito al momento", "Sold out for now")}
                  </p>
                )}
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs tabular-nums text-espresso-500">
                    {formatEuro(line.unitPrice)} {t("cad.", "each")}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onQty(line.lineId, 0)}
                      aria-label={t(`Rimuovi ${line.name}`, `Remove ${line.name}`)}
                      className="grid h-8 w-8 place-items-center rounded-full text-espresso-500 transition hover:bg-cream-100 hover:text-cherry"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <QtyStepper size="sm" min={0} value={line.qty} onChange={(q) => onQty(line.lineId, q)} />
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="px-5 pb-6 pt-2">
        <label htmlFor="table-note" className="mb-2 block text-xs font-bold uppercase tracking-[0.12em] text-espresso-500">
          {t("Nota per il banco", "Note for the counter")}{" "}
          <span className="font-medium normal-case tracking-normal">{t("(facoltativa)", "(optional)")}</span>
        </label>
        <textarea
          id="table-note"
          value={note}
          onChange={(e) => onNoteChange(e.target.value.slice(0, 200))}
          rows={2}
          placeholder={t(
            "Es. portate tutto insieme, siamo allergici alla frutta secca…",
            "E.g. bring everything together, we are allergic to nuts…",
          )}
          className="w-full resize-none rounded-2xl bg-white px-4 py-3 text-sm ring-1 ring-cream-200 placeholder:text-espresso-500 focus:outline-none focus:ring-2 focus:ring-terra"
        />
      </div>

      <div className="sticky bottom-0 mt-auto border-t border-cream-200 bg-cream/95 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <div className="mb-3 flex items-baseline justify-between">
          <span className="text-sm text-espresso-500">{t("Totale", "Total")}</span>
          <span className="font-serif text-2xl font-semibold tabular-nums">{formatEuro(total)}</span>
        </div>
        {blockedReason && (
          <p className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900 ring-1 ring-amber-200" role="alert">
            {blockedReason}
          </p>
        )}
        <button
          type="button"
          onClick={onSubmit}
          disabled={blocked || submitting || !!blockedReason}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-full bg-terra-700 px-5 text-[15px] font-semibold text-white shadow-lg shadow-terra/30 transition hover:bg-terra-600 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-cream-300 disabled:text-espresso-500 disabled:shadow-none"
        >
          {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Wallet className="h-5 w-5" />}
          {submitting ? t("Invio in corso…", "Sending…") : t("Invia Ordine al Banco (Paga in Cassa)", "Send order to the counter (pay at the till)")}
        </button>
        <p className="mt-2 text-center text-[11px] text-espresso-500">
          {t(
            `Nessun pagamento online: saldi in cassa indicando il Tavolo ${tableId}.`,
            `No online payment: pay at the till and tell us it is Table ${tableId}.`,
          )}
        </p>
      </div>
    </div>
  );
}
