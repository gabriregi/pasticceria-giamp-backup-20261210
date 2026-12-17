"use client";

import { Ban, Check, Clock, Loader2, Wallet } from "lucide-react";
import { useState } from "react";
import { describeOptions, formatEuro, formatTime } from "@/lib/format";
import { useLang } from "@/lib/i18n";
import type { Order } from "@/lib/types";
import { OrderTracker } from "./OrderTracker";

interface OrderStatusViewProps {
  order: Order;
  justSent: boolean;
  /** Rough minutes until it is ready (null when not applicable). */
  waitMin: number | null;
  onClose: () => void;
  onCancel: () => Promise<{ ok: boolean; message?: string }>;
}

export function OrderStatusView({ order, justSent, waitMin, onClose, onCancel }: OrderStatusViewProps) {
  const { lang, t } = useLang();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cancelled = order.status === "annullato";
  const canCancel = order.status === "inviato" && !order.paid;

  const cancel = async () => {
    setBusy(true);
    setError(null);
    const res = await onCancel();
    setBusy(false);
    if (!res.ok) {
      setError(res.message ?? t("Non è stato possibile annullare l'ordine.", "The order could not be cancelled."));
      setConfirming(false);
    }
  };

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex flex-col items-center px-6 pb-2 pt-8 text-center">
        <div
          className={`grid h-16 w-16 place-items-center rounded-full text-white shadow-lg ${
            cancelled ? "bg-espresso-500 shadow-espresso/20" : "bg-basil-600 shadow-basil/30"
          } ${justSent ? "animate-pop" : ""}`}
        >
          {cancelled ? <Ban className="h-8 w-8" /> : <Check className="h-8 w-8" strokeWidth={3} />}
        </div>
        <h2 className="mt-4 font-serif text-2xl font-semibold">
          {cancelled
            ? t("Ordine annullato", "Order cancelled")
            : justSent
              ? t("Ordine inviato al banco!", "Order sent to the counter!")
              : t(`Ordine n. ${order.code}`, `Order no. ${order.code}`)}
        </h2>
        <p className="mt-1 text-sm text-espresso-500">
          {t("Tavolo", "Table")} {order.tableId} · {t("ordine n.", "order no.")} {order.code} · {formatTime(order.createdAt)}
        </p>
        {cancelled && (
          <p className="mt-2 text-sm text-espresso-700">
            {order.cancelledBy === "banco"
              ? t("Il banco ha annullato l'ordine", "The counter cancelled this order") +
                (order.cancelReason ? ` (${order.cancelReason})` : "") +
                t(". Chiedi pure al personale.", ". Please ask the staff.")
              : t("Hai annullato questo ordine.", "You cancelled this order.")}
          </p>
        )}
      </div>

      {!cancelled && waitMin !== null && (
        <p className="mx-5 mt-3 flex items-center justify-center gap-1.5 rounded-2xl bg-cream-100 px-3 py-2 text-sm font-medium text-espresso-700">
          <Clock className="h-4 w-4 text-terra-700" />
          {t(`Attesa stimata: circa ${waitMin} min`, `Estimated wait: about ${waitMin} min`)}
        </p>
      )}

      <div className="mx-5 mt-5 rounded-3xl bg-white p-5 ring-1 ring-cream-200">
        <OrderTracker status={order.status} />
      </div>

      <div className="mx-5 mt-4 rounded-3xl bg-white p-5 ring-1 ring-cream-200">
        <ul className="space-y-2.5">
          {order.lines.map((l) => {
            const details = describeOptions(l, lang);
            return (
              <li key={l.lineId} className="flex justify-between gap-3 text-sm">
                <span className="min-w-0">
                  <span className="font-semibold">
                    {l.qty}× {l.name}
                  </span>
                  {details.length > 0 && <span className="block text-xs text-espresso-500">{details.join(" · ")}</span>}
                </span>
                <span className="shrink-0 tabular-nums">{formatEuro(l.unitPrice * l.qty)}</span>
              </li>
            );
          })}
        </ul>
        {order.note && <p className="mt-3 rounded-xl bg-cream-100 px-3 py-2 text-xs italic text-espresso-700">“{order.note}”</p>}
        <div className="mt-4 flex items-baseline justify-between border-t border-dashed border-cream-300 pt-3">
          <span className="text-sm text-espresso-500">{t("Totale", "Total")}</span>
          <span className={`font-serif text-xl font-semibold tabular-nums ${cancelled ? "line-through" : ""}`}>{formatEuro(order.total)}</span>
        </div>
      </div>

      {!cancelled &&
        (order.paid ? (
          <div className="mx-5 mt-4 flex items-start gap-3 rounded-2xl bg-basil-100 p-4 text-sm text-basil-600" role="status">
            <Check className="mt-0.5 h-5 w-5 shrink-0" />
            <p>
              <strong>{t("Pagato", "Paid")}</strong> · {t("grazie e a presto!", "thank you, see you soon!")}
            </p>
          </div>
        ) : (
          <div className="mx-5 mt-4 flex items-start gap-3 rounded-2xl bg-terra-50 p-4 text-sm text-terra-700">
            <Wallet className="mt-0.5 h-5 w-5 shrink-0" />
            <p>
              {lang === "en" ? (
                <>
                  <strong>Pay at the till</strong> when you are done, telling us it is <strong>Table {order.tableId}</strong>. Thank you!
                </>
              ) : (
                <>
                  <strong>Paga in cassa</strong> quando hai finito, indicando il <strong>Tavolo {order.tableId}</strong>. Grazie!
                </>
              )}
            </p>
          </div>
        ))}

      {canCancel && (
        <div className="mx-5 mt-3">
          {confirming ? (
            <div className="rounded-2xl bg-cherry-100 p-3.5" role="alertdialog" aria-label={t("Conferma annullamento", "Confirm cancellation")}>
              <p className="text-sm font-semibold text-cherry">{t("Vuoi annullare questo ordine?", "Cancel this order?")}</p>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={cancel}
                  disabled={busy}
                  className="flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-cherry text-sm font-semibold text-white active:scale-95 disabled:opacity-60"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />} {t("Sì, annulla", "Yes, cancel")}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="h-10 rounded-full bg-white px-4 text-sm font-semibold text-espresso-700 ring-1 ring-cream-300"
                >
                  {t("No", "No")}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="w-full rounded-full py-2.5 text-sm font-semibold text-cherry underline-offset-2 hover:underline"
            >
              {t("Annulla ordine", "Cancel order")}
            </button>
          )}
          <p className="mt-1 text-center text-[11px] text-espresso-500">
            {t("Puoi annullare finché il banco non lo prende in carico.", "You can cancel until the counter starts preparing it.")}
          </p>
        </div>
      )}
      {error && (
        <p className="mx-5 mt-2 text-center text-sm font-semibold text-cherry" role="alert">
          {error}
        </p>
      )}

      <div className="sticky bottom-0 mt-auto px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-5">
        <button
          type="button"
          onClick={onClose}
          className="h-12 w-full rounded-full bg-espresso font-semibold text-cream transition hover:bg-espresso-800 active:scale-[0.98]"
        >
          {t("Torna al menu", "Back to the menu")}
        </button>
      </div>
    </div>
  );
}
