"use client";

import { AlertTriangle, CalendarCheck, Download, FileSpreadsheet, Loader2, RotateCcw, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { buildReport } from "@/lib/shop";
import { reportUrl } from "./ReportPanel";
import { formatEuro } from "@/lib/format";
import type { ShopState } from "@/lib/types";

interface ClosurePanelProps {
  state: ShopState;
  demo: boolean;
  onClose: () => void;
  onCloseDay: () => Promise<{ ok: boolean; message?: string }>;
  onResetDemo: () => void;
}

const fmtDate = (ts: number) =>
  new Date(ts).toLocaleString("it-IT", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** End-of-day summary: takings, orders, best sellers. Closing archives everything paid and delivered. */
export function ClosurePanel({ state, demo, onClose, onCloseDay, onResetDemo }: ClosurePanelProps) {
  const report = useMemo(() => buildReport(state), [state]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [downloadOnClose, setDownloadOnClose] = useState(true);

  const open = state.orders.filter((o) => !o.archived && (o.status === "inviato" || o.status === "in_preparazione")).length;
  const history = [...state.closures].reverse().slice(0, 7);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (!confirmReset) return;
    const t = window.setTimeout(() => setConfirmReset(false), 3500);
    return () => window.clearTimeout(t);
  }, [confirmReset]);

  const close = async () => {
    setBusy(true);
    const res = await onCloseDay();
    setBusy(false);
    if (res.ok) {
      if (downloadOnClose) {
        // The server has saved the closed day: download its full report right away.
        const a = document.createElement("a");
        a.href = reportUrl({ period: "lastClosure" });
        a.download = "";
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      onClose();
    } else setMessage(res.message ?? "Impossibile chiudere la giornata.");
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-espresso/50 p-4 backdrop-blur-sm animate-fade-in" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="closure-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl bg-cream p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="closure-title" className="flex items-center gap-2 font-serif text-2xl font-semibold">
              <CalendarCheck className="h-6 w-6 text-terra" /> Chiusura giornata
            </h2>
            <p className="text-sm text-espresso-500">
              {report.from ? `Dal ${fmtDate(report.from)}` : "Da quando il banco è in uso"}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Chiudi" className="grid h-9 w-9 place-items-center rounded-full hover:bg-cream-200">
            <X className="h-5 w-5" />
          </button>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-3">
          <Stat label="Incassato" value={formatEuro(report.revenue)} accent />
          <Stat label="Ancora da incassare" value={formatEuro(report.unpaid)} warn={report.unpaid > 0} />
          <Stat label="Comande" value={String(report.orders)} />
          <Stat label="Annullate" value={String(report.cancelled)} />
        </dl>

        {report.items.length > 0 && (
          <section className="mt-5">
            <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-espresso-500">Più venduti</h3>
            <ol className="mt-2 space-y-1.5">
              {report.items.map((it, i) => (
                <li key={it.name} className="flex items-center gap-2 text-sm">
                  <span className="w-5 text-right font-bold tabular-nums text-terra-600">{i + 1}</span>
                  <span className="flex-1 truncate font-medium">{it.name}</span>
                  <span className="font-bold tabular-nums">{it.qty}×</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {(open > 0 || report.unpaid > 0) && (
          <p className="mt-5 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200" role="alert">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {open > 0 && `${open} ${open === 1 ? "comanda è ancora da servire" : "comande sono ancora da servire"}. `}
              {report.unpaid > 0 && "Ci sono tavoli non ancora pagati: restano visibili in “Da pagare in cassa”."}
            </span>
          </p>
        )}
        {message && (
          <p className="mt-3 text-sm font-semibold text-cherry" role="alert">
            {message}
          </p>
        )}

        <a
          href={reportUrl({ period: "current" })}
          download
          className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white font-semibold ring-1 ring-cream-300 transition hover:bg-cream-100"
        >
          <FileSpreadsheet className="h-4 w-4 text-terra" /> Scarica il report Excel della giornata
        </a>

        <label className="mt-4 flex items-center gap-2 text-sm text-espresso-700">
          <input
            type="checkbox"
            checked={downloadOnClose}
            onChange={(e) => setDownloadOnClose(e.target.checked)}
            className="h-4 w-4 accent-[var(--color-espresso)]"
          />
          Scarica il report in automatico quando chiudo la giornata
        </label>

        <button
          type="button"
          onClick={close}
          disabled={busy}
          className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-espresso font-semibold text-cream shadow-lg shadow-espresso/20 transition hover:bg-espresso-800 active:scale-[0.98] disabled:opacity-60"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Chiudi la giornata e archivia le comande pagate
        </button>

        {history.length > 0 && (
          <section className="mt-6 border-t border-cream-200 pt-4">
            <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-espresso-500">Chiusure precedenti</h3>
            <ul className="mt-2 divide-y divide-cream-200 text-sm">
              {history.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-espresso-500">{fmtDate(c.at)}</span>
                  <span className="ml-auto">
                    <strong className="tabular-nums">{formatEuro(c.revenue)}</strong>
                    <span className="ml-2 text-xs text-espresso-500">{c.orders} comande</span>
                  </span>
                  <a
                    href={reportUrl({ period: "closure", id: c.id })}
                    download
                    aria-label={`Scarica il report del ${fmtDate(c.at)}`}
                    className="grid h-8 w-8 place-items-center rounded-full ring-1 ring-cream-300 hover:bg-white"
                  >
                    <Download className="h-4 w-4" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {demo && (
          <button
            type="button"
            onClick={() => {
              if (confirmReset) {
                onResetDemo();
                setConfirmReset(false);
                onClose();
              } else setConfirmReset(true);
            }}
            className={`mt-6 flex items-center gap-2 text-xs font-semibold ${confirmReset ? "text-cherry" : "text-espresso-500 hover:text-espresso"}`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {confirmReset ? "Tocca di nuovo: azzera comande e incassi (solo demo)" : "Azzera demo"}
          </button>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, accent, warn }: { label: string; value: string; accent?: boolean; warn?: boolean }) {
  return (
    <div className={`rounded-2xl p-4 ring-1 ${accent ? "bg-espresso text-cream ring-espresso" : warn ? "bg-amber-50 ring-amber-200" : "bg-white ring-cream-200"}`}>
      <dt className={`text-[11px] font-semibold uppercase tracking-wide ${accent ? "text-cream/70" : "text-espresso-500"}`}>{label}</dt>
      <dd className="mt-1 font-serif text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
