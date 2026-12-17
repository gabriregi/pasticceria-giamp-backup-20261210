"use client";

import { Download, FileSpreadsheet, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { formatEuro } from "@/lib/format";
import type { DayClosure } from "@/lib/types";

type Kind = "current" | "today" | "yesterday" | "week" | "month" | "custom";

const OPTIONS: { kind: Kind; label: string; hint: string }[] = [
  { kind: "current", label: "Giornata in corso", hint: "Dall'ultima chiusura a adesso" },
  { kind: "today", label: "Oggi", hint: "Dalla mezzanotte" },
  { kind: "yesterday", label: "Ieri", hint: "Tutta la giornata di ieri" },
  { kind: "week", label: "Ultimi 7 giorni", hint: "Oggi compreso" },
  { kind: "month", label: "Questo mese", hint: "Dal giorno 1" },
  { kind: "custom", label: "Scegli le date", hint: "Un giorno o un intervallo" },
];

const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const fmtClosure = (ts: number) =>
  new Date(ts).toLocaleString("it-IT", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export const reportUrl = (params: Record<string, string>) => `/api/staff/report?${new URLSearchParams(params).toString()}`;

/** Downloadable Excel report for any period, plus the reports of past "chiusure". */
export function ReportPanel({ closures, onClose }: { closures: DayClosure[]; onClose: () => void }) {
  const [kind, setKind] = useState<Kind>("current");
  const [from, setFrom] = useState(todayKey);
  const [to, setTo] = useState(todayKey);
  const history = useMemo(() => [...closures].reverse().slice(0, 30), [closures]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const invalidRange = kind === "custom" && (!from || !to || to < from);
  const href = reportUrl(kind === "custom" ? { period: "custom", from, to } : { period: kind });

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-espresso/50 p-4 backdrop-blur-sm animate-fade-in" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl bg-cream p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="report-title" className="flex items-center gap-2 font-serif text-2xl font-semibold">
              <FileSpreadsheet className="h-6 w-6 text-terra" /> Report vendite
            </h2>
            <p className="text-sm text-espresso-500">File Excel con tutte le comande del periodo scelto.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Chiudi" className="grid h-9 w-9 place-items-center rounded-full hover:bg-cream-200">
            <X className="h-5 w-5" />
          </button>
        </div>

        <fieldset className="mt-5">
          <legend className="text-xs font-bold uppercase tracking-[0.12em] text-espresso-500">Periodo</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {OPTIONS.map((o) => (
              <label
                key={o.kind}
                className={`cursor-pointer rounded-2xl p-3 ring-1 transition ${
                  kind === o.kind ? "bg-espresso text-cream ring-espresso" : "bg-white ring-cream-200 hover:ring-cream-300"
                }`}
              >
                <input type="radio" name="period" value={o.kind} checked={kind === o.kind} onChange={() => setKind(o.kind)} className="sr-only" />
                <span className="block text-sm font-semibold">{o.label}</span>
                <span className={`block text-xs ${kind === o.kind ? "text-cream/70" : "text-espresso-500"}`}>{o.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {kind === "custom" && (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="text-sm font-semibold">
              Dal
              <input type="date" value={from} max={todayKey()} onChange={(e) => setFrom(e.target.value)} className="mt-1 h-11 w-full rounded-xl bg-white px-3 ring-1 ring-cream-300 focus:outline-none focus:ring-2 focus:ring-terra" />
            </label>
            <label className="text-sm font-semibold">
              Al
              <input type="date" value={to} max={todayKey()} onChange={(e) => setTo(e.target.value)} className="mt-1 h-11 w-full rounded-xl bg-white px-3 ring-1 ring-cream-300 focus:outline-none focus:ring-2 focus:ring-terra" />
            </label>
            {invalidRange && <p className="col-span-2 text-sm font-semibold text-cherry">La data di fine deve essere uguale o successiva a quella di inizio.</p>}
          </div>
        )}

        <a
          href={invalidRange ? undefined : href}
          aria-disabled={invalidRange}
          download
          className={`mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-espresso font-semibold text-cream shadow-lg shadow-espresso/20 transition hover:bg-espresso-800 active:scale-[0.98] ${
            invalidRange ? "pointer-events-none opacity-50" : ""
          }`}
        >
          <Download className="h-4 w-4" /> Scarica il report Excel
        </a>

        <p className="mt-3 text-xs leading-relaxed text-espresso-500">
          Contiene: riepilogo con incassi e tempi di servizio, elenco comande, ogni articolo con le personalizzazioni, vendite per prodotto e
          categoria, fasce orarie, tavoli, giorni, gusti di gelato, comande annullate e chiamate.
        </p>

        {history.length > 0 && (
          <section className="mt-6 border-t border-cream-200 pt-4">
            <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-espresso-500">Report delle chiusure</h3>
            <ul className="mt-2 divide-y divide-cream-200 text-sm">
              {history.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-espresso-500">{fmtClosure(c.at)}</span>
                  <span className="ml-auto tabular-nums">
                    <strong>{formatEuro(c.revenue)}</strong>
                    <span className="ml-2 text-xs text-espresso-500">{c.orders} comande</span>
                  </span>
                  <a
                    href={reportUrl({ period: "closure", id: c.id })}
                    download
                    aria-label={`Scarica il report della chiusura del ${fmtClosure(c.at)}`}
                    className="grid h-9 w-9 place-items-center rounded-full text-espresso-700 ring-1 ring-cream-300 hover:bg-white"
                  >
                    <Download className="h-4 w-4" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
