"use client";

import { ArrowLeft, Printer, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";

interface TableInfo {
  id: string;
  key: string;
}

/** Printable QR codes. Each code embeds the table's secret, so only people at the table can order. */
export function QrSheet() {
  const [tables, setTables] = useState<TableInfo[] | null>(null);
  const [requireKey, setRequireKey] = useState(true);
  const [denied, setDenied] = useState(false);
  const [base, setBase] = useState("");

  useEffect(() => {
    setBase(window.location.origin);
    fetch("/api/staff/tables", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) return setDenied(true);
        const data = (await res.json()) as { tables: TableInfo[]; requireKey: boolean };
        setTables(data.tables);
        setRequireKey(data.requireKey);
      })
      .catch(() => setDenied(true));
  }, []);

  const cleanBase = base.replace(/\/+$/, "");
  const isLocal = /localhost|127\.0\.0\.1/.test(cleanBase);

  if (denied) {
    return (
      <main className="paper grid min-h-dvh place-items-center px-5 text-center">
        <div>
          <p className="font-serif text-xl font-semibold">Accesso riservato al personale</p>
          <Link href="/staff" className="mt-3 inline-block font-semibold text-terra-700 underline">
            Vai al banco e inserisci il PIN
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="paper min-h-dvh">
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 print:max-w-none print:p-0">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 print:hidden">
          <div>
            <Link href="/staff" className="mb-2 inline-flex items-center gap-1.5 text-sm font-semibold text-espresso-500 hover:text-espresso">
              <ArrowLeft className="h-4 w-4" /> Torna al banco
            </Link>
            <h1 className="font-serif text-3xl font-semibold">QR dei tavoli</h1>
            <p className="max-w-2xl text-espresso-500">
              {requireKey ? (
                <span className="inline-flex items-start gap-1.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-basil-600" />
                  Ogni QR contiene il codice segreto del tavolo: senza, non si può ordinare. Non pubblicare questi codici online.
                </span>
              ) : (
                "Il codice segreto non è obbligatorio in questa modalità (sviluppo/demo)."
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={base}
              onChange={(e) => setBase(e.target.value)}
              aria-label="Indirizzo base per i QR"
              spellCheck={false}
              className="h-11 w-72 rounded-xl bg-white px-3 text-sm ring-1 ring-cream-300 focus:outline-none focus:ring-2 focus:ring-terra"
            />
            <button
              type="button"
              onClick={() => window.print()}
              className="flex h-11 items-center gap-2 rounded-xl bg-espresso px-4 text-sm font-semibold text-cream transition hover:bg-espresso-800"
            >
              <Printer className="h-4 w-4" /> Stampa
            </button>
          </div>
        </div>

        {isLocal && (
          <p className="mb-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200 print:hidden" role="note">
            Questo indirizzo funziona solo su questo computer. Per i telefoni dei clienti inserisci l&apos;indirizzo pubblico del sito
            (o l&apos;IP del computer sulla rete Wi-Fi, es. http://192.168.1.20:3000) prima di stampare.
          </p>
        )}

        {!tables ? (
          <div className="h-40 animate-pulse rounded-3xl bg-cream-200" aria-busy="true" />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 print:grid-cols-3 print:gap-6">
            {tables.map((t) => {
              const url = `${cleanBase}/table/${t.id}${requireKey ? `?k=${t.key}` : ""}`;
              return (
                <div
                  key={t.id}
                  className="flex flex-col items-center rounded-3xl bg-white p-4 text-center ring-1 ring-cream-200 print:break-inside-avoid print:shadow-none"
                >
                  <p className="font-serif text-xs italic text-terra-700">Pasticceria Giamp</p>
                  <p className="font-serif text-2xl font-semibold">Tavolo {t.id}</p>
                  <div className="my-3 rounded-2xl bg-cream p-3">
                    <QRCodeSVG value={url} size={124} fgColor="#2C1E16" bgColor="#FAF7F2" level="M" marginSize={0} />
                  </div>
                  <p className="text-[11px] text-espresso-500">Inquadra, ordina, paga in cassa</p>
                  <p className="text-[11px] text-espresso-500">Scan, order, pay at the counter</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
