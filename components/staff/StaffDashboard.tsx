"use client";

import {
  Bell,
  BellOff,
  BookOpen,
  CalendarCheck,
  ClipboardList,
  FileSpreadsheet,
  LayoutGrid,
  LogOut,
  QrCode,
  Radio,
  Repeat,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Brand } from "@/components/Brand";
import { ModeSwitcher } from "@/components/ModeSwitcher";
import { useNow } from "@/components/ui/hooks";
import { ToastStack, useToasts } from "@/components/ui/Toasts";
import { useShop } from "@/context/ShopContext";
import { playChime, unlockAudio } from "@/lib/chime";
import { formatEuro } from "@/lib/format";
import { AvailabilityPanel, type ToggleEntry } from "./AvailabilityPanel";
import { ClosurePanel } from "./ClosurePanel";
import { MenuEditorPanel } from "./MenuEditorPanel";
import { OrdersPanel } from "./OrdersPanel";
import { ReportPanel } from "./ReportPanel";

const SOUND_KEY = "giamp:staff:sound";
const REPEAT_KEY = "giamp:staff:repeat";
const REPEAT_EVERY_MS = 10_000;

type Tab = "disponibilita" | "comande" | "menu";

export function StaffDashboard({ demo, onLogout }: { demo: boolean; onLogout: () => void }) {
  const {
    state,
    ready,
    online,
    pending,
    menu,
    flavors,
    isAvailable,
    toggleAvailability,
    setAvailability,
    setStock,
    resetMorning,
    advanceOrder,
    setOrderStatus,
    archiveDelivered,
    unarchiveOrder,
    setOrdersPaid,
    cancelOrder,
    resolveCall,
    closeDay,
    editMenuItem,
    addMenuItem,
    removeMenuItem,
    resetDemo,
  } = useShop();
  const { toasts, push, dismiss } = useToasts(3500);
  const now = useNow(1000);

  const [tab, setTab] = useState<Tab>("disponibilita");
  const [soundOn, setSoundOn] = useState(true);
  const [repeatOn, setRepeatOn] = useState(true);
  const [highlightIds, setHighlightIds] = useState<Set<string>>(() => new Set());
  const [flashIds, setFlashIds] = useState<Set<string>>(() => new Set());
  const [mounted, setMounted] = useState(false);
  const [closureOpen, setClosureOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  // Persisted preferences + unlock Web Audio on the first interaction.
  useEffect(() => {
    setMounted(true);
    setSoundOn(window.localStorage.getItem(SOUND_KEY) !== "off");
    setRepeatOn(window.localStorage.getItem(REPEAT_KEY) !== "off");
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    window.localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    if (next) {
      unlockAudio();
      playChime();
    }
  };

  const toggleRepeat = () => {
    const next = !repeatOn;
    setRepeatOn(next);
    window.localStorage.setItem(REPEAT_KEY, next ? "on" : "off");
  };

  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;

  // ── Detect brand-new orders (from any table / device) ───────────
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!ready) return;
    if (!seen.current) {
      seen.current = new Set(state.orders.map((o) => o.id));
      return;
    }
    const fresh = state.orders.filter((o) => !seen.current!.has(o.id));
    if (fresh.length === 0) return;
    fresh.forEach((o) => seen.current!.add(o.id));
    setHighlightIds((prev) => new Set([...prev, ...fresh.map((o) => o.id)]));
    if (soundRef.current) playChime();
    for (const o of fresh) {
      push(
        {
          tone: "info",
          title: `Nuova comanda · Tavolo ${o.tableId}`,
          body: `${o.lines.reduce((s, l) => s + l.qty, 0)} pezzi · ${formatEuro(o.total)}`,
          action: { label: "Vedi", onClick: () => setTab("comande") },
        },
        6000,
      );
    }
    const ids = fresh.map((o) => o.id);
    window.setTimeout(() => {
      setHighlightIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });
    }, 9000);
  }, [state.orders, ready, push]);

  // ── Detect calls from the tables ("cameriere" / "conto") ────────
  const seenCalls = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!ready) return;
    if (!seenCalls.current) {
      seenCalls.current = new Set(state.calls.map((c) => c.id));
      return;
    }
    const fresh = state.calls.filter((c) => !seenCalls.current!.has(c.id));
    if (fresh.length === 0) return;
    fresh.forEach((c) => seenCalls.current!.add(c.id));
    if (soundRef.current) playChime();
    for (const c of fresh) {
      push(
        {
          tone: "warn",
          title: `Tavolo ${c.tableId} ${c.kind === "conto" ? "chiede il conto" : "chiama il cameriere"}`,
          action: { label: "Vedi", onClick: () => setTab("comande") },
        },
        8000,
      );
    }
  }, [state.calls, ready, push]);

  const live = state.orders.filter((o) => !o.archived && o.status !== "annullato");
  const activeCount = live.filter((o) => o.status !== "consegnato").length;
  const newCount = live.filter((o) => o.status === "inviato").length;
  const openCalls = state.calls.filter((c) => !c.done).length;

  // ── Keep ringing until the new order is accepted ────────────────
  const hasWaiting = newCount > 0;
  useEffect(() => {
    if (!soundOn || !repeatOn || !hasWaiting) return;
    const id = window.setInterval(() => playChime(), REPEAT_EVERY_MS);
    return () => window.clearInterval(id);
  }, [soundOn, repeatOn, hasWaiting]);

  useEffect(() => {
    const badge = newCount + openCalls;
    document.title = badge > 0 ? `(${badge}) Banco · Pasticceria Giamp` : "Banco · Pasticceria Giamp";
  }, [newCount, openCalls]);

  // ── Availability toggle with undo ───────────────────────────────
  const flashTimer = useRef<number | null>(null);
  const handleToggle = useCallback(
    (entry: ToggleEntry) => {
      const wasAvailable = isAvailable(entry.id);
      toggleAvailability(entry.id);
      setFlashIds(new Set([entry.id]));
      if (flashTimer.current) window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setFlashIds(new Set()), 900);
      push(
        {
          tone: wasAvailable ? "warn" : "success",
          title: `${entry.name} → ${wasAvailable ? "Esaurito" : "Disponibile"}`,
          body: "Aggiornato su tutti i tavoli",
          action: { label: "Annulla", onClick: () => setAvailability(entry.id, wasAvailable) },
        },
        3000,
      );
    },
    [isAvailable, toggleAvailability, setAvailability, push],
  );

  const handleReset = () => {
    resetMorning();
    push({ tone: "success", title: "Buongiorno! Tutto disponibile", body: "Vetrina e scorte azzerate su tutti i tavoli." });
  };

  const handleCancel = (id: string, reason?: string) => {
    void cancelOrder(id, reason).then((res) => {
      if (!res.ok) push({ tone: "warn", title: "Impossibile annullare", body: res.message });
    });
  };

  const tabButton = (id: Tab, label: string, Icon: typeof LayoutGrid, n: number | null) => (
    <button
      key={id}
      type="button"
      role="tab"
      aria-selected={tab === id}
      onClick={() => setTab(id)}
      className={`flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold transition ${
        tab === id ? "bg-cream text-espresso" : "bg-white/10 text-cream/80"
      }`}
    >
      <Icon className="h-4 w-4" />
      {label}
      {n !== null && n > 0 && <span className="rounded-full bg-terra px-2 py-0.5 text-[11px] font-bold tabular-nums text-white">{n}</span>}
    </button>
  );

  return (
    <div className="min-h-dvh bg-cream-100/60">
      {/* Top bar */}
      <header className="sticky top-0 z-40 bg-espresso text-cream shadow-lg shadow-espresso/20">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
          <Brand size="sm" tone="light" subtitle="Banco · Gestione live" />

          {online ? (
            <div className="hidden items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-cream/90 md:flex">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400/70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              <Radio className="h-3.5 w-3.5" /> Sincronizzato con i tavoli
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-full bg-cherry px-3 py-1.5 text-xs font-bold text-white" role="status">
              <WifiOff className="h-3.5 w-3.5" /> Offline
              {pending > 0 && <span>· {pending} {pending === 1 ? "azione" : "azioni"} in coda</span>}
            </div>
          )}

          <div className="ml-auto flex flex-wrap items-center gap-2 sm:gap-3">
            <ModeSwitcher className="hidden sm:inline-flex" />
            <time className="hidden font-serif text-2xl font-semibold tabular-nums text-cream lg:block" suppressHydrationWarning>
              {mounted ? new Date(now).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }) : "--:--"}
            </time>
            <button
              type="button"
              onClick={() => setClosureOpen(true)}
              className="flex h-11 items-center gap-2 rounded-full bg-white/10 px-4 text-sm font-semibold text-cream/90 transition hover:bg-white/15 active:scale-95"
            >
              <CalendarCheck className="h-4 w-4" />
              <span className="hidden xl:inline">Chiusura giornata</span>
            </button>
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="flex h-11 items-center gap-2 rounded-full bg-white/10 px-4 text-sm font-semibold text-cream/90 transition hover:bg-white/15 active:scale-95"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span className="hidden xl:inline">Report</span>
            </button>
            <Link
              href="/staff/qr"
              className="flex h-11 items-center gap-2 rounded-full bg-white/10 px-4 text-sm font-semibold text-cream/90 transition hover:bg-white/15 active:scale-95"
            >
              <QrCode className="h-4 w-4" />
              <span className="hidden xl:inline">QR tavoli</span>
            </Link>
            <button
              type="button"
              onClick={toggleRepeat}
              aria-pressed={repeatOn}
              title="Ripeti l'avviso finché la comanda non viene accettata"
              className={`grid h-11 w-11 place-items-center rounded-full transition active:scale-95 ${
                repeatOn && soundOn ? "bg-white/20 text-cream" : "bg-white/10 text-cream/60 hover:bg-white/15"
              }`}
            >
              <Repeat className="h-4 w-4" />
              <span className="sr-only">Ripeti avviso finché non accettata: {repeatOn ? "attivo" : "disattivato"}</span>
            </button>
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={soundOn}
              className={`flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold transition active:scale-95 ${
                soundOn ? "bg-terra-700 text-white" : "bg-white/10 text-cream/80 hover:bg-white/15"
              }`}
            >
              {soundOn ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
              <span className="hidden sm:inline">{soundOn ? "Avviso sonoro attivo" : "Suono disattivato"}</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Esci dal banco"
              title="Esci"
              className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-cream/80 transition hover:bg-white/15 active:scale-95"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Phone / tablet: all three sections. Desktop: choose what the left column shows. */}
        <div className="mx-auto grid max-w-[1600px] grid-cols-3 gap-1 px-4 pb-3 sm:px-6 lg:hidden" role="tablist">
          {tabButton("disponibilita", "Disponibilità", LayoutGrid, null)}
          {tabButton("comande", "Comande", ClipboardList, activeCount + openCalls)}
          {tabButton("menu", "Menu", BookOpen, null)}
        </div>
        <div className="mx-auto hidden max-w-[1600px] grid-cols-2 gap-1 px-6 pb-3 lg:grid lg:max-w-md lg:justify-self-start" role="tablist">
          {tabButton("disponibilita", "Disponibilità", LayoutGrid, null)}
          {tabButton("menu", "Menu e prezzi", BookOpen, null)}
        </div>
      </header>

      <main
        className={`mx-auto grid max-w-[1600px] gap-6 px-4 py-6 transition-opacity duration-300 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(380px,460px)] ${
          ready ? "opacity-100" : "opacity-0"
        }`}
      >
        <div className={tab === "comande" ? "hidden lg:block" : "block"}>
          {tab === "menu" ? (
            <MenuEditorPanel menu={menu} onEdit={editMenuItem} onAdd={addMenuItem} onRemove={removeMenuItem} />
          ) : (
            <AvailabilityPanel
              menu={menu}
              flavors={flavors}
              stock={state.stock}
              isAvailable={isAvailable}
              flashIds={flashIds}
              onToggle={handleToggle}
              onSetStock={setStock}
              onResetMorning={handleReset}
            />
          )}
        </div>
        <div className={`${tab === "comande" ? "block" : "hidden lg:block"} lg:sticky lg:top-28 lg:max-h-[calc(100dvh-8rem)] lg:self-start lg:overflow-y-auto lg:pr-1`}>
          <OrdersPanel
            splits={state.splits}
            orders={state.orders}
            calls={state.calls}
            highlightIds={highlightIds}
            onAdvance={advanceOrder}
            onSetStatus={setOrderStatus}
            onArchive={archiveDelivered}
            onUnarchive={unarchiveOrder}
            onSetPaid={setOrdersPaid}
            onCancel={handleCancel}
            onResolveCall={resolveCall}
          />
        </div>
      </main>

      {reportOpen && <ReportPanel closures={state.closures} onClose={() => setReportOpen(false)} />}
      {closureOpen && (
        <ClosurePanel state={state} demo={demo} onClose={() => setClosureOpen(false)} onCloseDay={closeDay} onResetDemo={resetDemo} />
      )}

      <ToastStack toasts={toasts} onDismiss={dismiss} className="bottom-4 sm:left-auto sm:right-4 sm:mx-0" />
    </div>
  );
}
