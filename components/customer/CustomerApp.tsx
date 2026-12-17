"use client";

import { BellRing, ChevronRight, Languages, Receipt, Search, ShoppingBag, WifiOff, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Brand } from "@/components/Brand";
import { ModeSwitcher } from "@/components/ModeSwitcher";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ToastStack, useToasts } from "@/components/ui/Toasts";
import { useShop } from "@/context/ShopContext";
import { ALLERGENS } from "@/data/allergens";
import { CATEGORIES } from "@/data/menuData";
import { CATEGORY_EN, FLAVOR_EN, itemDescription, itemName } from "@/data/menuEn";
import { formatEuro, linesCount, linesTotal, statusLabel } from "@/lib/format";
import { useLang } from "@/lib/i18n";
import { estimateWaitMin, isAvailableIn, lineIsAvailable, nextShare, tableDue } from "@/lib/shop";
import type { CartLine, CategoryId, MenuItem, OrderStatus } from "@/lib/types";
import { CartDrawer } from "./CartDrawer";
import { CategoryTabs } from "./CategoryTabs";
import { CoffeeCustomizer } from "./CoffeeCustomizer";
import { GelatoBuilder } from "./GelatoBuilder";
import { MenuItemCard } from "./MenuItemCard";
import { OrderStatusView } from "./OrderStatusView";
import { OrderTracker } from "./OrderTracker";
import { useCart } from "./useCart";

type Sheet =
  | { kind: "item"; item: MenuItem; key: number }
  | { kind: "cart" }
  | { kind: "order"; orderId: string; justSent: boolean };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export function CustomerApp({ tableId, orderingBlocked }: { tableId: string; orderingBlocked: boolean }) {
  const { state, ready, online, menu, flavors: flavorList, availability, isAvailable, placeOrder, cancelOrder, callStaff } = useShop();
  const { lang, setLang, t } = useLang();
  const cart = useCart(tableId);
  const { toasts, push, dismiss } = useToasts();

  const [activeCat, setActiveCat] = useState<CategoryId>(CATEGORIES[0].id);
  const sectionRefs = useRef(new Map<CategoryId, HTMLElement>());
  const scrollLock = useRef<number | null>(null);

  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [bump, setBump] = useState(0);
  const [flashIds, setFlashIds] = useState<Set<string>>(() => new Set());
  const [lastLiveUpdate, setLastLiveUpdate] = useState<number | null>(null);
  const [hour, setHour] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [avoid, setAvoid] = useState<string[]>([]);
  const [showAllergens, setShowAllergens] = useState(false);
  const [showAllOrders, setShowAllOrders] = useState(false);

  useEffect(() => setHour(new Date().getHours()), []);

  const openSheet = useCallback((s: Sheet) => {
    setSheet(s);
    setSheetOpen(true);
  }, []);
  const closeSheet = useCallback(() => setSheetOpen(false), []);

  // ── Menu (localised, filtered) ──────────────────────────────────
  const categories = useMemo(
    () => CATEGORIES.map((c) => (lang === "en" ? { ...c, ...CATEGORY_EN[c.id] } : c)),
    [lang],
  );
  const visibleMenu = useMemo(() => menu.filter((i) => !i.hidden), [menu]);
  const anyAllergenData = visibleMenu.some((i) => i.allergens !== undefined);
  const needle = norm(search.trim());
  const filtering = needle !== "" || avoid.length > 0;

  const matches = useCallback(
    (i: MenuItem) => {
      if (needle) {
        const hay = norm(`${i.name} ${i.description} ${itemName(i, "en")} ${itemDescription(i, "en")}`);
        if (!hay.includes(needle)) return false;
      }
      if (avoid.length > 0 && i.allergens?.some((a) => avoid.includes(a))) return false;
      return true;
    },
    [needle, avoid],
  );

  const sections = useMemo(
    () =>
      categories
        .map((cat) => ({
          cat,
          all: visibleMenu.filter((i) => i.category === cat.id),
          items: visibleMenu.filter((i) => i.category === cat.id && matches(i)),
        }))
        .filter((s) => s.items.length > 0),
    [categories, visibleMenu, matches],
  );
  const sectionsKey = sections.map((s) => s.cat.id).join(",");

  // ── Derived data ────────────────────────────────────────────────
  const unavailable = useMemo(
    () => new Set(cart.lines.filter((l) => !lineIsAvailable(availability, l)).map((l) => l.lineId)),
    [cart.lines, availability],
  );

  const qtyByItem = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of cart.lines) m.set(l.itemId, (m.get(l.itemId) ?? 0) + l.qty);
    return m;
  }, [cart.lines]);

  const tableOrders = useMemo(
    () => state.orders.filter((o) => o.tableId === tableId).sort((a, b) => b.createdAt - a.createdAt),
    [state.orders, tableId],
  );
  const toPay = tableOrders.filter((o) => !o.paid && o.status !== "annullato");
  // What is still due, net of pieces or "alla romana" shares already paid at the till.
  const toPayTotal = tableDue(state, tableId);
  const split = state.splits?.[tableId];
  const shownOrders = showAllOrders ? tableOrders : tableOrders.slice(0, 2);

  const count = linesCount(cart.lines);
  const total = linesTotal(cart.lines);

  const lineName = useCallback(
    (l: { itemId: string; name: string }) => {
      const it = menu.find((i) => i.id === l.itemId);
      return it ? itemName(it, lang) : l.name;
    },
    [menu, lang],
  );

  // ── Live: items in the cart that just sold out (or came back) ───
  const notifiedRef = useRef(new Set<string>());
  useEffect(() => {
    if (!ready || !cart.loaded) return;
    const notified = notifiedRef.current;
    for (const line of cart.lines) {
      const out = unavailable.has(line.lineId);
      if (out && !notified.has(line.lineId)) {
        notified.add(line.lineId);
        const itemOut = !isAvailableIn(availability, line.itemId);
        const flavors = (line.options.flavors ?? []).filter((f) => !isAvailableIn(availability, f));
        const names = flavors
          .map((f) => (lang === "en" ? FLAVOR_EN[f]?.name : undefined) ?? flavorList.find((g) => g.id === f)?.name ?? f)
          .join(", ");
        push(
          {
            tone: "warn",
            title: itemOut
              ? t(`${lineName(line)}: appena esaurito`, `${lineName(line)}: just sold out`)
              : t(`Gusto ${names} appena finito`, `Flavour ${names} just ran out`),
            body: itemOut
              ? t("L'abbiamo segnalato nel tuo ordine.", "We flagged it in your order.")
              : t(`Era nel tuo ${lineName(line)}: sostituiscilo o rimuovilo.`, `It was in your ${lineName(line)}: replace or remove it.`),
            action: { label: t("Vedi", "View"), onClick: () => openSheet({ kind: "cart" }) },
          },
          6500,
        );
      } else if (!out && notified.has(line.lineId)) {
        notified.delete(line.lineId);
        push({ tone: "success", title: t(`${lineName(line)} è di nuovo disponibile`, `${lineName(line)} is available again`) }, 3500);
      }
    }
  }, [unavailable, cart.lines, cart.loaded, ready, availability, push, openSheet, lineName, lang, t]);

  // ── Live: highlight menu items whose availability just changed ──
  const prevAvailability = useRef<Record<string, boolean> | null>(null);
  const flashTimer = useRef<number | null>(null);
  useEffect(() => {
    if (!ready) return;
    const prev = prevAvailability.current;
    prevAvailability.current = availability;
    if (!prev) return;
    const ids = [...menu.map((i) => i.id), ...flavorList.map((f) => f.id)];
    const changed = ids.filter((id) => isAvailableIn(prev, id) !== isAvailableIn(availability, id));
    if (changed.length === 0) return;
    setFlashIds(new Set(changed));
    setLastLiveUpdate(Date.now());
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlashIds(new Set()), 1500);
  }, [availability, menu, flavorList, ready]);

  // ── Live: order status / payment updates from the counter ───────
  const prevOrders = useRef<Map<string, { status: OrderStatus; paid: boolean }> | null>(null);
  useEffect(() => {
    if (!ready) return;
    const prev = prevOrders.current;
    prevOrders.current = new Map(tableOrders.map((o) => [o.id, { status: o.status, paid: !!o.paid }]));
    if (!prev) return;
    for (const o of tableOrders) {
      const before = prev.get(o.id);
      if (!before) continue;
      if (before.status !== o.status) {
        const msg: Record<OrderStatus, { title: string; body?: string } | null> = {
          inviato: null,
          in_preparazione: {
            title: t("Il tuo ordine è in preparazione", "Your order is being prepared"),
            body: t("Il banco ci sta lavorando proprio ora.", "The counter is working on it right now."),
          },
          consegnato: {
            title: t("Ordine consegnato", "Order delivered"),
            body: t("Buona colazione da Pasticceria Giamp!", "Enjoy your treat from Pasticceria Giamp!"),
          },
          annullato: {
            title: t("Il banco ha annullato l'ordine", "The counter cancelled your order"),
            body: o.cancelReason ?? t("Chiedi pure al personale.", "Please ask the staff."),
          },
        };
        const m = msg[o.status];
        if (m && !(o.status === "annullato" && o.cancelledBy === "cliente")) {
          push({
            tone: o.status === "consegnato" ? "success" : o.status === "annullato" ? "warn" : "info",
            title: `${m.title} · n. ${o.code}`,
            body: m.body,
          });
        }
      } else if (!before.paid && o.paid) {
        push({
          tone: "success",
          title: t(`Pagamento ricevuto · n. ${o.code}`, `Payment received · no. ${o.code}`),
          body: t("Grazie e a presto!", "Thank you, see you soon!"),
        });
      }
    }
  }, [tableOrders, ready, push, t]);

  // ── Scroll-spy for the sticky category tabs ─────────────────────
  useEffect(() => {
    if (!ready) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (scrollLock.current) return;
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const id = visible[0]?.target.getAttribute("data-cat") as CategoryId | undefined;
        if (id) setActiveCat(id);
      },
      { rootMargin: "-72px 0px -60% 0px" },
    );
    sectionRefs.current.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [ready, sectionsKey]);

  const selectCategory = (id: CategoryId) => {
    setActiveCat(id);
    if (scrollLock.current) window.clearTimeout(scrollLock.current);
    scrollLock.current = window.setTimeout(() => (scrollLock.current = null), 800);
    sectionRefs.current.get(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // ── Actions ─────────────────────────────────────────────────────
  const stockLeft = (id: string) => state.stock[id];

  const handleAdd = (item: MenuItem) => {
    if (!isAvailable(item.id)) return;
    const left = stockLeft(item.id);
    if (left !== undefined && (qtyByItem.get(item.id) ?? 0) >= left) {
      push({ tone: "warn", title: t(`Di ${itemName(item, lang)} ne restano solo ${left}`, `Only ${left} ${itemName(item, lang)} left`) }, 3000);
      return;
    }
    if (item.customization === "none") {
      cart.add({ itemId: item.id, name: item.name, emoji: item.emoji, unitPrice: item.price, qty: 1, options: {} });
      setBump((b) => b + 1);
      return;
    }
    openSheet({ kind: "item", item, key: Date.now() });
  };

  const handleConfirmLine = (line: Omit<CartLine, "lineId">) => {
    cart.add(line);
    closeSheet();
    setBump((b) => b + 1);
    push({ tone: "success", title: t(`${line.qty}× ${lineName(line)} aggiunto all'ordine`, `${line.qty}× ${lineName(line)} added to your order`) }, 2200);
  };

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    const result = await placeOrder(tableId, cart.lines, note);
    setSubmitting(false);
    if (result.ok) {
      cart.clear();
      setNote("");
      setSheet({ kind: "order", orderId: result.order.id, justSent: true });
      setSheetOpen(true);
      return;
    }
    const wait = result.retryAfterSec ?? 15;
    const failures: Record<string, { title: string; body?: string }> = {
      unavailable: {
        title: t("Qualcosa è appena terminato", "Something just ran out"),
        body: t("Controlla gli articoli segnalati nel carrello.", "Check the flagged items in your cart."),
      },
      stock: {
        title: t("Alcune quantità non sono più disponibili", "Some quantities are no longer available"),
        body: t("Riduci le quantità e riprova.", "Reduce the quantities and try again."),
      },
      rate: {
        title: t("Un attimo di pazienza", "One moment please"),
        body: t(`Riprova tra ${wait} secondi.`, `Try again in ${wait} seconds.`),
      },
      too_many: {
        title: t("Hai già diverse comande in attesa", "You already have several orders waiting"),
        body: t("Aspetta che il banco le prenda in carico.", "Wait for the counter to pick them up."),
      },
      forbidden: {
        title: t("Scansiona il QR del tuo tavolo", "Scan your table's QR code"),
        body: t("Serve per poter ordinare.", "You need it to place an order."),
      },
      offline: { title: t("Nessuna connessione", "No connection"), body: t("Riprova tra un momento.", "Please try again in a moment.") },
    };
    push(
      { tone: "warn", ...(failures[result.reason] ?? { title: t("Impossibile inviare l'ordine", "Could not send the order"), body: result.message }) },
      6000,
    );
  };

  const askStaff = async (kind: "cameriere" | "conto") => {
    const res = await callStaff(kind);
    push(
      res.ok
        ? {
            tone: "success",
            title: kind === "conto" ? t("Conto richiesto", "Bill requested") : t("Cameriere chiamato", "Waiter called"),
            body: t("Arriviamo subito!", "We'll be right with you!"),
          }
        : { tone: "warn", title: t("Richiesta non inviata", "Request not sent"), body: res.message },
      3500,
    );
  };
  const hasCall = (kind: "cameriere" | "conto") => state.calls.some((c) => c.kind === kind);

  const sheetOrder = sheet?.kind === "order" ? state.orders.find((o) => o.id === sheet.orderId) : undefined;
  const greeting =
    hour === null
      ? t("Benvenuti", "Welcome")
      : hour < 12
        ? t("Buongiorno", "Good morning")
        : hour < 18
          ? t("Buon pomeriggio", "Good afternoon")
          : t("Buonasera", "Good evening");

  const blockedReason = orderingBlocked
    ? t("Per ordinare scansiona il QR code che trovi sul tuo tavolo.", "To order, scan the QR code on your table.")
    : undefined;

  return (
    <div className="paper min-h-dvh">
      {ready && !online && (
        <div className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-cherry px-4 py-2 text-sm font-semibold text-white" role="status">
          <WifiOff className="h-4 w-4" /> {t("Connessione assente: riprovo…", "No connection: retrying…")}
        </div>
      )}
      <div className="mx-auto max-w-lg pb-32">
        <div className="flex justify-center pt-3 empty:hidden">
          <ModeSwitcher />
        </div>

        {/* Header */}
        <header className="px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <div className="flex items-center justify-between gap-3">
            <Brand size="sm" subtitle="Bra · Piemonte" />
            <div className="flex shrink-0 items-center gap-2">
              <div className="flex items-center rounded-full bg-white p-0.5 text-xs font-bold ring-1 ring-cream-200" role="group" aria-label={t("Lingua", "Language")}>
                <Languages className="ml-2 h-3.5 w-3.5 text-espresso-500" aria-hidden />
                {(["it", "en"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={lang === l}
                    onClick={() => setLang(l)}
                    className={`rounded-full px-2.5 py-1.5 transition ${lang === l ? "bg-espresso text-cream" : "text-espresso-700"}`}
                  >
                    {l.toUpperCase()}
                  </button>
                ))}
              </div>
              <div className="flex flex-col items-center rounded-2xl bg-white px-3.5 py-1.5 shadow-sm ring-1 ring-cream-200">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-espresso-500">{t("Tavolo", "Table")}</span>
                <span className="font-serif text-2xl font-semibold leading-none text-terra-700">{tableId}</span>
              </div>
            </div>
          </div>

          <div className="relative mt-4 overflow-hidden rounded-3xl bg-espresso p-5 text-cream shadow-xl shadow-espresso/15">
            <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-terra/25 blur-2xl" aria-hidden />
            <p className="font-serif text-2xl font-semibold">
              {greeting} <span className="italic text-terra">{t(`al Tavolo ${tableId}`, `at Table ${tableId}`)}</span>
            </p>
            <p className="mt-1 text-sm text-cream/80">
              {t("Ordina da qui, ti portiamo tutto al tavolo. Paghi comodamente in cassa.", "Order from here and we'll bring everything to your table. Pay at the till.")}
            </p>
            <div className="mt-4 flex items-center gap-2 text-xs font-medium text-cream/90" aria-live="polite">
              <span className="relative flex h-2.5 w-2.5">
                <span className={`absolute inline-flex h-full w-full rounded-full ${online ? "animate-ping bg-emerald-400/70" : ""}`} />
                <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${online ? "bg-emerald-400" : "bg-cherry"}`} />
              </span>
              <span>
                {online
                  ? t("Collegato al banco · disponibilità in tempo reale", "Connected to the counter · live availability")
                  : t("Non collegato al banco", "Not connected to the counter")}
              </span>
              {lastLiveUpdate && (
                <span key={lastLiveUpdate} className="ml-auto rounded-full bg-terra-700 px-2 py-0.5 text-[10px] font-bold text-white animate-pop">
                  {t("Aggiornato ora", "Updated now")}
                </span>
              )}
            </div>
          </div>

          {blockedReason && (
            <p className="mt-3 rounded-2xl bg-amber-50 p-3.5 text-sm font-semibold text-amber-900 ring-1 ring-amber-200" role="alert">
              {blockedReason}
            </p>
          )}

          {/* This table's orders, bill and quick requests */}
          {shownOrders.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => openSheet({ kind: "order", orderId: o.id, justSent: false })}
              className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-white p-3.5 text-left ring-1 ring-cream-200 transition hover:ring-cream-300 active:scale-[0.99] animate-rise"
            >
              <div className="min-w-0 flex-1">
                <div className="mb-2 flex items-center justify-between gap-2 text-sm">
                  <span className="font-semibold">
                    {t("Ordine n.", "Order no.")} {o.code}
                  </span>
                  <span className="flex items-center gap-1.5">
                    {o.paid && o.status !== "annullato" && (
                      <span className="rounded-full bg-basil-100 px-2 py-0.5 text-[11px] font-bold text-basil-600">{t("Pagato", "Paid")}</span>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        o.status === "consegnato"
                          ? "bg-basil-100 text-basil-600"
                          : o.status === "annullato"
                            ? "bg-cream-200 text-espresso-700"
                            : "bg-terra-100 text-terra-700"
                      }`}
                    >
                      {statusLabel(o.status, lang)}
                    </span>
                  </span>
                </div>
                <OrderTracker status={o.status} compact />
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-espresso-500" />
            </button>
          ))}
          {tableOrders.length > 2 && (
            <button type="button" onClick={() => setShowAllOrders((v) => !v)} className="mt-2 w-full text-center text-xs font-semibold text-terra-700 hover:underline">
              {showAllOrders ? t("Mostra meno", "Show less") : t(`Mostra tutti gli ordini (${tableOrders.length})`, `Show all orders (${tableOrders.length})`)}
            </button>
          )}

          {toPay.length > 0 && toPayTotal > 0 && (
            <div className="mt-3 rounded-2xl bg-terra-50 px-4 py-3 text-sm text-terra-700 ring-1 ring-terra/20">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{t("Conto del tavolo da pagare in cassa", "Table bill to pay at the till")}</span>
                <span className="font-serif text-xl font-semibold tabular-nums">{formatEuro(toPayTotal)}</span>
              </div>
              {split && (
                <p className="mt-1 text-xs">
                  {t(
                    `Conto diviso alla romana in ${split.parts}: pagate ${split.paid.length} quote, ognuno paga ${formatEuro(nextShare(state, tableId))}`,
                    `Bill split ${split.parts} ways: ${split.paid.length} paid, ${formatEuro(nextShare(state, tableId))} each`,
                  )}
                </p>
              )}
            </div>
          )}

          {!orderingBlocked && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(
                [
                  { kind: "cameriere", label: t("Chiama il cameriere", "Call the waiter"), icon: BellRing },
                  { kind: "conto", label: t("Chiedi il conto", "Ask for the bill"), icon: Receipt },
                ] as const
              ).map(({ kind, label, icon: Icon }) => (
                <button
                  key={kind}
                  type="button"
                  disabled={hasCall(kind)}
                  onClick={() => void askStaff(kind)}
                  className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-white text-sm font-semibold ring-1 ring-cream-300 transition hover:bg-cream-100 active:scale-[0.98] disabled:bg-basil-100 disabled:text-basil-600 disabled:ring-basil/30"
                >
                  <Icon className="h-4 w-4" /> {hasCall(kind) ? t("Richiesta inviata ✓", "Request sent ✓") : label}
                </button>
              ))}
            </div>
          )}

          {/* Search + allergen filter */}
          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-espresso-500" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Cerca nel menu…", "Search the menu…")}
              aria-label={t("Cerca nel menu", "Search the menu")}
              className="h-12 w-full rounded-2xl bg-white pl-10 pr-10 text-sm ring-1 ring-cream-200 placeholder:text-espresso-500 focus:outline-none focus:ring-2 focus:ring-terra"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label={t("Cancella ricerca", "Clear search")}
                className="absolute right-2.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-espresso-500 hover:bg-cream-100"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {anyAllergenData && (
            <div className="mt-2">
              <button type="button" onClick={() => setShowAllergens((v) => !v)} aria-expanded={showAllergens} className="text-xs font-semibold text-terra-700 hover:underline">
                {avoid.length > 0
                  ? t(`Allergeni da evitare (${avoid.length})`, `Allergens to avoid (${avoid.length})`)
                  : t("Filtra per allergeni", "Filter by allergens")}
              </button>
              {showAllergens && (
                <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={t("Allergeni da evitare", "Allergens to avoid")}>
                  {ALLERGENS.map((a) => {
                    const on = avoid.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setAvoid((prev) => (on ? prev.filter((x) => x !== a.id) : [...prev, a.id]))}
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${on ? "bg-cherry text-white" : "bg-white text-espresso-700 ring-1 ring-cream-300"}`}
                      >
                        {a[lang]}
                      </button>
                    );
                  })}
                  <p className="mt-1 w-full text-[11px] text-espresso-500">
                    {t(
                      "Nascondiamo solo i prodotti con allergeni dichiarati. Gli altri sono segnalati: chiedi sempre al personale.",
                      "We only hide products with declared allergens. The others are flagged: always ask the staff.",
                    )}
                  </p>
                </div>
              )}
            </div>
          )}
        </header>

        <CategoryTabs categories={sections.map((s) => s.cat)} active={activeCat} onSelect={selectCategory} />

        {/* Menu */}
        <main className={`space-y-10 px-4 pt-6 transition-opacity duration-300 ${ready ? "opacity-100" : "opacity-0"}`}>
          {sections.length === 0 && (
            <p className="rounded-2xl bg-white p-6 text-center text-sm text-espresso-500 ring-1 ring-cream-200">
              {filtering ? t("Nessun prodotto corrisponde alla ricerca.", "No product matches your search.") : t("Il menu è in aggiornamento.", "The menu is being updated.")}
            </p>
          )}
          {sections.map(({ cat, all, items }) => {
            const availableCount = all.filter((i) => isAvailable(i.id)).length;
            return (
              <section
                key={cat.id}
                data-cat={cat.id}
                ref={(el) => {
                  if (el) sectionRefs.current.set(cat.id, el);
                  else sectionRefs.current.delete(cat.id);
                }}
                className="scroll-mt-20"
                aria-labelledby={`cat-${cat.id}`}
              >
                <div className="mb-4 flex items-end justify-between gap-3">
                  <div>
                    <h2 id={`cat-${cat.id}`} className="font-serif text-[26px] font-semibold leading-tight">
                      {cat.label}
                    </h2>
                    <p className="text-sm text-espresso-500">{cat.subtitle}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-cream-100 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-espresso-700">
                    {availableCount}/{all.length} {t("disponibili", "available")}
                  </span>
                </div>

                {cat.id === "gelateria" && (
                  <div className="mb-4 rounded-2xl bg-white p-4 ring-1 ring-cream-200">
                    <p className="mb-3 text-xs font-bold uppercase tracking-[0.12em] text-espresso-500">{t("Gusti in vetrina adesso", "Flavours in the display now")}</p>
                    <div className="flex flex-wrap gap-2">
                      {flavorList.map((f) => {
                        const ok = isAvailable(f.id);
                        return (
                          <span
                            key={f.id}
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 transition-all duration-300 ${
                              ok ? "bg-cream text-espresso-700 ring-cream-200" : "bg-cream-100/60 text-espresso-500 line-through ring-transparent"
                            } ${flashIds.has(f.id) ? "animate-flash" : ""}`}
                          >
                            <span className={`h-3 w-3 rounded-full ring-1 ring-espresso/10 ${ok ? "" : "opacity-40 grayscale"}`} style={{ background: f.swatch }} />
                            {(lang === "en" ? FLAVOR_EN[f.id]?.name : undefined) ?? f.name}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  {items.map((item) => (
                    <MenuItemCard
                      key={item.id}
                      item={item}
                      available={isAvailable(item.id)}
                      flash={flashIds.has(item.id)}
                      qtyInCart={qtyByItem.get(item.id) ?? 0}
                      left={stockLeft(item.id)}
                      allergensUnknown={avoid.length > 0 && item.allergens === undefined}
                      onAdd={handleAdd}
                    />
                  ))}
                </div>
              </section>
            );
          })}

          <footer className="border-t border-cream-200 pb-6 pt-6 text-center text-xs leading-relaxed text-espresso-500">
            <p>{t("Allergeni e ingredienti: chiedi pure al personale, saremo felici di aiutarti.", "Allergens and ingredients: please ask our staff, we'll be happy to help.")}</p>
            <p className="mt-1 font-serif text-sm italic text-espresso-700">Pasticceria Giamp · Bra (CN)</p>
          </footer>
        </main>
      </div>

      {/* Floating cart */}
      {count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] animate-rise">
          <button
            type="button"
            onClick={() => openSheet({ kind: "cart" })}
            className={`mx-auto flex h-16 w-full max-w-lg items-center gap-3 rounded-full pl-2 pr-6 text-left shadow-2xl transition active:scale-[0.98] ${
              unavailable.size > 0 ? "bg-cherry text-white shadow-cherry/30" : "bg-espresso text-cream shadow-espresso/30"
            }`}
          >
            <span key={bump} className="relative grid h-12 w-12 place-items-center rounded-full bg-white/12 animate-pop">
              <ShoppingBag className="h-5 w-5" />
              <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-terra-700 px-1 text-[11px] font-bold text-white ring-2 ring-espresso">
                {count}
              </span>
            </span>
            <span className="flex-1">
              <span className="block text-[15px] font-semibold">
                {unavailable.size > 0 ? t("Controlla il tuo ordine", "Check your order") : t("Vedi il tuo ordine", "View your order")}
              </span>
              <span className="block text-xs opacity-80">
                {unavailable.size > 0
                  ? t(
                      `${unavailable.size} ${unavailable.size === 1 ? "articolo esaurito" : "articoli esauriti"}`,
                      `${unavailable.size} ${unavailable.size === 1 ? "item sold out" : "items sold out"}`,
                    )
                  : t(`${count} ${count === 1 ? "articolo" : "articoli"} · Tavolo ${tableId}`, `${count} ${count === 1 ? "item" : "items"} · Table ${tableId}`)}
              </span>
            </span>
            <span className="font-serif text-xl font-semibold tabular-nums">{formatEuro(total)}</span>
          </button>
        </div>
      )}

      <ToastStack toasts={toasts} onDismiss={dismiss} />

      <BottomSheet
        open={sheetOpen}
        onClose={closeSheet}
        label={sheet?.kind === "cart" ? t("Il tuo ordine", "Your order") : sheet?.kind === "order" ? t("Stato dell'ordine", "Order status") : t("Personalizza", "Customise")}
        hideClose={sheet?.kind === "order"}
      >
        {sheet?.kind === "item" &&
          (sheet.item.customization === "gelato" ? (
            <GelatoBuilder key={sheet.key} initialItem={sheet.item} isAvailable={isAvailable} onConfirm={handleConfirmLine} />
          ) : (
            <CoffeeCustomizer key={sheet.key} item={sheet.item} available={isAvailable(sheet.item.id)} onConfirm={handleConfirmLine} />
          ))}
        {sheet?.kind === "cart" && (
          <CartDrawer
            tableId={tableId}
            lines={cart.lines.map((l) => ({ ...l, name: lineName(l) }))}
            unavailable={unavailable}
            note={note}
            onNoteChange={setNote}
            onQty={cart.setQty}
            onRemoveUnavailable={() => cart.removeMany(unavailable)}
            onSubmit={handleSubmit}
            submitting={submitting}
            blockedReason={blockedReason}
          />
        )}
        {sheet?.kind === "order" && sheetOrder && (
          <OrderStatusView
            order={{ ...sheetOrder, lines: sheetOrder.lines.map((l) => ({ ...l, name: lineName(l) })) }}
            justSent={sheet.justSent}
            waitMin={estimateWaitMin(state.orders, sheetOrder)}
            onClose={closeSheet}
            onCancel={async () => {
              const res = await cancelOrder(sheetOrder.id);
              if (res.ok) push({ tone: "info", title: t("Ordine annullato", "Order cancelled") }, 3500);
              return res;
            }}
          />
        )}
      </BottomSheet>
    </div>
  );
}
