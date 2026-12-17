"use client";

import { ArrowUpRight, Bell, Columns2, ExternalLink, QrCode, Smartphone, Store, Zap } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Brand } from "@/components/Brand";
import { ModeSwitcher } from "@/components/ModeSwitcher";
import { useShop } from "@/context/ShopContext";
import { DEFAULT_TABLE_COUNT } from "@/data/menuData";
import { SHOP } from "@/data/shop";

export function DemoLauncher() {
  const { state, availability } = useShop();
  const [baseUrl, setBaseUrl] = useState("");
  const [demoTable, setDemoTable] = useState("4");
  const [tableCount, setTableCount] = useState(DEFAULT_TABLE_COUNT);

  useEffect(() => {
    setBaseUrl(window.location.origin);
    fetch("/api/config", { cache: "no-store" })
      .then((r) => r.json())
      .then((c: { tables?: number }) => c.tables && setTableCount(c.tables))
      .catch(() => {});
  }, []);

  const cleanBase = baseUrl.replace(/\/+$/, "");
  const tables = Array.from({ length: tableCount }, (_, i) => String(i + 1));
  const soldOut = Object.values(availability).filter((v) => v === false).length;
  const activeOrders = state.orders.filter((o) => o.status === "inviato" || o.status === "in_preparazione").length;

  return (
    <div className="paper min-h-dvh">
      {/* Nav */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <Brand size="sm" />
        <ModeSwitcher />
      </div>

      {/* Table-ordering system */}
      <section className="mx-auto max-w-7xl px-5 pb-12 pt-6 sm:px-8 sm:pt-12">
        <div className="grid items-end gap-10 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-terra-100 px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] text-terra-700">
              <Zap className="h-3.5 w-3.5" /> Sincronizzazione live tra tutti i dispositivi
            </p>
            <h1 className="mt-5 font-serif text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
              Ordina dal tavolo.
              <br />
              <span className="italic text-terra">Il banco aggiorna in un tocco.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-espresso-500">
              I clienti inquadrano il QR e ordinano dal telefono. I baristi segnano un cornetto o un gusto di gelato come esaurito
              con un solo tocco: nessuno ordina più ciò che è finito.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#demo"
                className="flex h-12 items-center gap-2 rounded-full bg-espresso px-6 font-semibold text-cream shadow-lg shadow-espresso/20 transition hover:bg-espresso-800 active:scale-[0.98]"
              >
                <Columns2 className="h-4 w-4" /> Demo affiancata
              </a>
              <Link
                href="/table/4"
                target="_blank"
                className="flex h-12 items-center gap-2 rounded-full bg-white px-5 font-semibold ring-1 ring-cream-300 transition hover:bg-cream-100"
              >
                <Smartphone className="h-4 w-4" /> Apri Tavolo 4 <ArrowUpRight className="h-4 w-4 text-espresso-500" />
              </Link>
              <Link
                href="/staff"
                target="_blank"
                className="flex h-12 items-center gap-2 rounded-full bg-white px-5 font-semibold ring-1 ring-cream-300 transition hover:bg-cream-100"
              >
                <Store className="h-4 w-4" /> Apri Banco <ArrowUpRight className="h-4 w-4 text-espresso-500" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              { k: "Comande attive", v: activeOrders },
              { k: "Articoli esauriti", v: soldOut },
              { k: "Tavoli con QR", v: tables.length },
            ].map((s) => (
              <div key={s.k} className="rounded-3xl bg-white p-4 ring-1 ring-cream-200">
                <p className="font-serif text-4xl font-semibold tabular-nums text-espresso">{s.v}</p>
                <p className="mt-1 text-xs font-medium text-espresso-500">{s.k}</p>
              </div>
            ))}
            <div className="col-span-3 rounded-3xl bg-espresso p-5 text-sm text-cream/80">
              <p className="font-semibold text-cream">Come provarlo</p>
              <ol className="mt-2 list-decimal space-y-1 pl-4">
                <li>Apri il Tavolo 4 e il Banco (PIN in modalità demo: 1234).</li>
                <li>Al banco, tocca «Cornetto alla Crema»: risulta esaurito all&apos;istante.</li>
                <li>Invia un ordine dal tavolo: al banco suona l&apos;avviso.</li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* Side-by-side demo */}
      <section id="demo" className="scroll-mt-4 border-y border-cream-200 bg-cream-100/70">
        <div className="mx-auto max-w-[1600px] px-5 py-10 sm:px-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-serif text-3xl font-semibold">Demo affiancata</h2>
              <p className="text-espresso-500">Telefono del cliente e banco nella stessa pagina: le modifiche viaggiano in tempo reale.</p>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold">
              Tavolo
              <select
                value={demoTable}
                onChange={(e) => setDemoTable(e.target.value)}
                className="h-10 rounded-xl bg-white px-3 ring-1 ring-cream-300 focus:outline-none focus:ring-2 focus:ring-terra"
              >
                {tables.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-8 xl:grid-cols-[auto_minmax(0,1fr)]">
            {/* Phone frame */}
            <div className="mx-auto flex flex-col items-center">
              <div className="relative rounded-[3rem] bg-espresso p-3 shadow-2xl shadow-espresso/30 ring-1 ring-black/20">
                <div className="absolute left-1/2 top-3 z-10 h-6 w-28 -translate-x-1/2 rounded-b-2xl bg-espresso" aria-hidden />
                <iframe
                  key={demoTable}
                  src={`/table/${demoTable}`}
                  title={`Vista cliente · Tavolo ${demoTable}`}
                  className="h-[760px] w-[372px] max-w-[80vw] rounded-[2.3rem] bg-cream"
                />
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-sm text-espresso-500">
                <Smartphone className="h-4 w-4" /> Cliente · Tavolo {demoTable}
              </p>
            </div>

            {/* Staff frame */}
            <div className="flex min-w-0 flex-col">
              <div className="overflow-hidden rounded-3xl bg-white shadow-2xl shadow-espresso/15 ring-1 ring-cream-300">
                <div className="flex items-center gap-2 border-b border-cream-200 bg-cream-100 px-4 py-2.5">
                  <span className="h-3 w-3 rounded-full bg-cherry/70" />
                  <span className="h-3 w-3 rounded-full bg-amber-400/80" />
                  <span className="h-3 w-3 rounded-full bg-basil/70" />
                  <span className="ml-3 truncate rounded-lg bg-white px-3 py-1 text-xs text-espresso-500 ring-1 ring-cream-200">
                    {cleanBase || "…"}/staff
                  </span>
                  <Link
                    href="/staff"
                    target="_blank"
                    className="ml-auto text-espresso-500 hover:text-espresso"
                    aria-label="Apri il banco in una nuova scheda"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                </div>
                <iframe src="/staff" title="Banco · disponibilità e comande" className="h-[760px] w-full bg-cream" />
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-sm text-espresso-500">
                <Bell className="h-4 w-4" /> Clicca una volta dentro il banco per abilitare l&apos;avviso sonoro.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* QR codes live behind the staff PIN now */}
      <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
        <h2 className="flex items-center gap-2 font-serif text-3xl font-semibold">
          <QrCode className="h-7 w-7 text-terra" /> QR dei tavoli
        </h2>
        <p className="mt-1 max-w-2xl text-espresso-500">
          Ogni QR contiene un codice segreto, quindi si stampa solo dal banco, dopo aver inserito il PIN.
        </p>
        <Link
          href="/staff/qr"
          className="mt-4 inline-flex h-12 items-center gap-2 rounded-full bg-espresso px-6 font-semibold text-cream transition hover:bg-espresso-800"
        >
          Apri e stampa i QR <ArrowUpRight className="h-4 w-4" />
        </Link>
      </section>

      <footer className="border-t border-cream-200 py-8 text-center text-xs text-espresso-500">
        <p>
          Pasticceria Giamp · Bra ·{" "}
          <a href={SHOP.instagramUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-espresso">
            Instagram
          </a>{" "}
          ·{" "}
          <a href={SHOP.whatsappUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-espresso">
            WhatsApp
          </a>
        </p>
      </footer>
    </div>
  );
}
