/**
 * Detailed sales report (pure functions, no I/O): used by the downloadable Excel report.
 * All clock times are shown in the shop's time zone (Europe/Rome by default), even if the server runs in UTC.
 */
import { CATEGORIES, getFlavor } from "@/data/menuData";
import { paidValue, round2 } from "@/lib/shop";
import type { CategoryId, MenuItem, Order, OrderStatus, StaffCall } from "@/lib/types";

export const DEFAULT_TZ = "Europe/Rome";

// ── Time zone helpers ────────────────────────────────────────────────

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

function zonedParts(ts: number, tz: string): ZonedParts {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(ts));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") };
}

/** Milliseconds to add to UTC to get local time in `tz` at instant `ts`. */
function tzOffset(ts: number, tz: string) {
  const p = zonedParts(ts, tz);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(ts / 60_000) * 60_000;
}

/** UTC timestamp of local midnight of the given calendar date in `tz` (DST-safe). */
export function zonedMidnight(year: number, month: number, day: number, tz: string) {
  const guess = Date.UTC(year, month - 1, day);
  let ts = guess - tzOffset(guess, tz);
  ts = guess - tzOffset(ts, tz);
  return ts;
}

/** "YYYY-MM-DD" of `ts` in `tz`. */
export function zonedDateKey(ts: number, tz: string) {
  const p = zonedParts(ts, tz);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export const fmtDate = (ts: number, tz: string) =>
  new Intl.DateTimeFormat("it-IT", { timeZone: tz, day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(ts));
export const fmtTime = (ts: number, tz: string) =>
  new Intl.DateTimeFormat("it-IT", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ts));
export const fmtDateTime = (ts: number, tz: string) => `${fmtDate(ts, tz)} ${fmtTime(ts, tz)}`;
const fmtWeekday = (ts: number, tz: string) =>
  new Intl.DateTimeFormat("it-IT", { timeZone: tz, weekday: "long" }).format(new Date(ts));

// ── Periods ──────────────────────────────────────────────────────────

export type PeriodKind = "current" | "today" | "yesterday" | "week" | "month" | "custom";

export interface Period {
  from: number;
  /** Exclusive end. */
  to: number;
  label: string;
}

const parseDay = (s: string | undefined) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? "");
  return m ? { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) } : null;
};

/** Resolves a period choice to [from, to). Returns null for an invalid custom range. */
export function resolvePeriod(
  kind: PeriodKind,
  opts: { now: number; tz: string; lastClosureAt?: number; fromDay?: string; toDay?: string },
): Period | null {
  const { now, tz } = opts;
  const p = zonedParts(now, tz);
  const todayStart = zonedMidnight(p.year, p.month, p.day, tz);
  const dayStart = (offsetDays: number) => {
    const d = new Date(Date.UTC(p.year, p.month - 1, p.day + offsetDays));
    return zonedMidnight(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), tz);
  };
  switch (kind) {
    case "current": {
      const from = opts.lastClosureAt ?? 0;
      return { from, to: now + 1, label: from ? `Giornata in corso (dal ${fmtDateTime(from, tz)})` : "Dall'inizio" };
    }
    case "today":
      return { from: todayStart, to: now + 1, label: `Oggi, ${fmtDate(now, tz)}` };
    case "yesterday": {
      const from = dayStart(-1);
      return { from, to: todayStart, label: `Ieri, ${fmtDate(from, tz)}` };
    }
    case "week": {
      const from = dayStart(-6);
      return { from, to: now + 1, label: `Ultimi 7 giorni (${fmtDate(from, tz)} – ${fmtDate(now, tz)})` };
    }
    case "month": {
      const from = zonedMidnight(p.year, p.month, 1, tz);
      const name = new Intl.DateTimeFormat("it-IT", { timeZone: tz, month: "long", year: "numeric" }).format(new Date(now));
      return { from, to: now + 1, label: `Mese di ${name}` };
    }
    case "custom": {
      const a = parseDay(opts.fromDay);
      const b = parseDay(opts.toDay ?? opts.fromDay);
      if (!a || !b) return null;
      const from = zonedMidnight(a.y, a.m, a.d, tz);
      const end = new Date(Date.UTC(b.y, b.m - 1, b.d + 1));
      const to = zonedMidnight(end.getUTCFullYear(), end.getUTCMonth() + 1, end.getUTCDate(), tz);
      if (!(to > from) || to - from > 366 * 24 * 3600 * 1000) return null;
      const label = opts.fromDay === (opts.toDay ?? opts.fromDay) ? `Giorno ${fmtDate(from, tz)}` : `Dal ${fmtDate(from, tz)} al ${fmtDate(to - 1, tz)}`;
      return { from, to, label };
    }
  }
}

// ── Report ───────────────────────────────────────────────────────────

export const STATUS_IT: Record<OrderStatus, string> = {
  inviato: "Da preparare",
  in_preparazione: "In preparazione",
  consegnato: "Consegnato",
  annullato: "Annullato",
};

export interface ReportOrderRow {
  code: string;
  date: string;
  time: string;
  table: string;
  status: string;
  paid: boolean;
  paidAt: string;
  items: number;
  total: number;
  serviceMin: number | null;
  note: string;
  cancelReason: string;
  cancelledBy: string;
}

export interface ReportLineRow {
  code: string;
  date: string;
  time: string;
  table: string;
  product: string;
  category: string;
  details: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  status: string;
  paid: boolean;
}

export interface DetailedReport {
  title: string;
  period: Period & { fromText: string; toText: string };
  generatedAt: string;
  tz: string;
  summary: {
    orders: number;
    cancelled: number;
    gross: number;
    paid: number;
    unpaid: number;
    paidOrders: number;
    unpaidOrders: number;
    itemsSold: number;
    avgTicket: number;
    tables: number;
    avgServiceMin: number | null;
    avgStartMin: number | null;
    firstOrder: string;
    lastOrder: string;
    busiestHour: string;
    topProduct: string;
    waiterCalls: number;
    billCalls: number;
  };
  byCategory: { category: string; qty: number; revenue: number; share: number }[];
  byProduct: { product: string; category: string; qty: number; revenue: number; avgPrice: number; share: number }[];
  byHour: { hour: string; orders: number; items: number; revenue: number }[];
  byTable: { table: string; orders: number; items: number; gross: number; paid: number; unpaid: number; first: string; last: string }[];
  byDay: { date: string; weekday: string; orders: number; cancelled: number; gross: number; paid: number; avgTicket: number }[];
  flavors: { flavor: string; scoops: number }[];
  milk: { milk: string; qty: number }[];
  orders: ReportOrderRow[];
  lines: ReportLineRow[];
  cancelled: ReportOrderRow[];
  calls: { date: string; time: string; table: string; kind: string; handled: boolean }[];
}

export interface ReportInput {
  orders: Order[];
  calls: StaffCall[];
  period: Period;
  menu: MenuItem[];
  now: number;
  tz?: string;
  shopName?: string;
}

const avg = (xs: number[]) => (xs.length ? round2(xs.reduce((s, x) => s + x, 0) / xs.length) : null);
const share = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 1000 : 0);
const minutes = (a?: number, b?: number) => (a && b && b >= a ? round2((b - a) / 60_000) : null);
const categoryLabel = (id: CategoryId | undefined) => CATEGORIES.find((c) => c.id === id)?.label ?? "Altro";

const flavorLabel = (options: Order["lines"][number]["options"], id: string, i: number) =>
  options.flavorNames?.[i] ?? getFlavor(id)?.name ?? id;

/** Human description of a line's options ("Latte di avena · 2 gusti: Nocciola, Fragola"). */
export function lineDetails(options: Order["lines"][number]["options"]) {
  const out: string[] = [];
  if (options.milk && options.milk !== "Normale") out.push(`Latte: ${options.milk}`);
  if (options.sugar && options.sugar !== "Normale") out.push(options.sugar);
  if (options.temperature && options.temperature !== "Normale") out.push(options.temperature);
  if (options.flavors?.length) out.push(`Gusti: ${options.flavors.map((f, i) => flavorLabel(options, f, i)).join(", ")}`);
  if (options.panna) out.push("Panna");
  return out.join(" · ");
}

export function buildDetailedReport(input: ReportInput): DetailedReport {
  const tz = input.tz ?? DEFAULT_TZ;
  const { period } = input;
  const inPeriod = (ts: number) => ts >= period.from && ts < period.to;
  const scoped = input.orders.filter((o) => inPeriod(o.createdAt)).sort((a, b) => a.createdAt - b.createdAt);
  const valid = scoped.filter((o) => o.status !== "annullato");
  const cancelled = scoped.filter((o) => o.status === "annullato");
  const categoryOf = new Map(input.menu.map((m) => [m.id, m.category]));

  const gross = round2(valid.reduce((s, o) => s + o.total, 0));
  const paidOrders = valid.filter((o) => o.paid);
  // Includes the pieces already paid with "dividi per prodotto" on orders not fully paid yet.
  const paid = round2(valid.reduce((s, o) => s + paidValue(o), 0));
  const itemsSold = valid.reduce((s, o) => s + o.lines.reduce((t, l) => t + l.qty, 0), 0);

  // Products & categories
  const products = new Map<string, { product: string; category: string; qty: number; revenue: number }>();
  const categories = new Map<string, { qty: number; revenue: number }>();
  const flavors = new Map<string, number>();
  const milk = new Map<string, number>();
  for (const o of valid) {
    for (const l of o.lines) {
      const cat = categoryLabel(categoryOf.get(l.itemId));
      const rev = round2(l.unitPrice * l.qty);
      const p = products.get(l.name) ?? { product: l.name, category: cat, qty: 0, revenue: 0 };
      p.qty += l.qty;
      p.revenue = round2(p.revenue + rev);
      products.set(l.name, p);
      const c = categories.get(cat) ?? { qty: 0, revenue: 0 };
      c.qty += l.qty;
      c.revenue = round2(c.revenue + rev);
      categories.set(cat, c);
      for (const [i, f] of (l.options.flavors ?? []).entries()) {
        const name = flavorLabel(l.options, f, i);
        flavors.set(name, (flavors.get(name) ?? 0) + l.qty);
      }
      if (l.options.milk) milk.set(l.options.milk, (milk.get(l.options.milk) ?? 0) + l.qty);
    }
  }
  const byProduct = [...products.values()]
    .map((p) => ({ ...p, avgPrice: p.qty ? round2(p.revenue / p.qty) : 0, share: share(p.revenue, gross) }))
    .sort((a, b) => b.revenue - a.revenue || b.qty - a.qty);
  const byCategory = [...categories.entries()]
    .map(([category, c]) => ({ category, ...c, share: share(c.revenue, gross) }))
    .sort((a, b) => b.revenue - a.revenue);

  // Hours (only hours that had orders, in order)
  const hours = new Map<number, { orders: number; items: number; revenue: number }>();
  for (const o of valid) {
    const h = zonedParts(o.createdAt, tz).hour;
    const e = hours.get(h) ?? { orders: 0, items: 0, revenue: 0 };
    e.orders += 1;
    e.items += o.lines.reduce((t, l) => t + l.qty, 0);
    e.revenue = round2(e.revenue + o.total);
    hours.set(h, e);
  }
  const byHour = [...hours.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([h, e]) => ({ hour: `${String(h).padStart(2, "0")}:00–${String((h + 1) % 24).padStart(2, "0")}:00`, ...e }));
  const busiest = [...byHour].sort((a, b) => b.orders - a.orders || b.revenue - a.revenue)[0];

  // Tables
  const tables = new Map<string, Order[]>();
  for (const o of valid) tables.set(o.tableId, [...(tables.get(o.tableId) ?? []), o]);
  const byTable = [...tables.entries()]
    .sort((a, b) => Number(a[0]) - Number(b[0]) || a[0].localeCompare(b[0]))
    .map(([table, os]) => ({
      table,
      orders: os.length,
      items: os.reduce((s, o) => s + o.lines.reduce((t, l) => t + l.qty, 0), 0),
      gross: round2(os.reduce((s, o) => s + o.total, 0)),
      paid: round2(os.reduce((s, o) => s + paidValue(o), 0)),
      unpaid: round2(os.reduce((s, o) => s + o.total - paidValue(o), 0)),
      first: fmtTime(os[0].createdAt, tz),
      last: fmtTime(os[os.length - 1].createdAt, tz),
    }));

  // Days
  const days = new Map<string, Order[]>();
  for (const o of scoped) days.set(zonedDateKey(o.createdAt, tz), [...(days.get(zonedDateKey(o.createdAt, tz)) ?? []), o]);
  const byDay = [...days.entries()].sort().map(([, os]) => {
    const v = os.filter((o) => o.status !== "annullato");
    const g = round2(v.reduce((s, o) => s + o.total, 0));
    return {
      date: fmtDate(os[0].createdAt, tz),
      weekday: fmtWeekday(os[0].createdAt, tz),
      orders: v.length,
      cancelled: os.length - v.length,
      gross: g,
      paid: round2(v.reduce((s, o) => s + paidValue(o), 0)),
      avgTicket: v.length ? round2(g / v.length) : 0,
    };
  });

  const orderRow = (o: Order): ReportOrderRow => ({
    code: o.code,
    date: fmtDate(o.createdAt, tz),
    time: fmtTime(o.createdAt, tz),
    table: o.tableId,
    status: STATUS_IT[o.status],
    paid: !!o.paid,
    paidAt: o.paidAt ? fmtTime(o.paidAt, tz) : "",
    items: o.lines.reduce((t, l) => t + l.qty, 0),
    total: o.total,
    serviceMin: minutes(o.createdAt, o.deliveredAt),
    note: o.note ?? "",
    cancelReason: o.cancelReason ?? "",
    cancelledBy: o.cancelledBy ?? "",
  });

  const lines: ReportLineRow[] = [];
  for (const o of scoped) {
    for (const l of o.lines) {
      lines.push({
        code: o.code,
        date: fmtDate(o.createdAt, tz),
        time: fmtTime(o.createdAt, tz),
        table: o.tableId,
        product: l.name,
        category: categoryLabel(categoryOf.get(l.itemId)),
        details: lineDetails(l.options),
        qty: l.qty,
        unitPrice: l.unitPrice,
        lineTotal: round2(l.unitPrice * l.qty),
        status: STATUS_IT[o.status],
        paid: !!o.paid,
      });
    }
  }

  const calls = input.calls.filter((c) => inPeriod(c.at)).sort((a, b) => a.at - b.at);

  return {
    title: `Report vendite · ${input.shopName ?? "Pasticceria Giamp"}`,
    period: {
      ...period,
      // A period that starts "from the beginning" (first ever closure) is shown from its first order.
      fromText: period.from > 1 ? fmtDateTime(period.from, tz) : scoped[0] ? fmtDateTime(scoped[0].createdAt, tz) : "—",
      toText: fmtDateTime(Math.min(period.to - 1, input.now), tz),
    },
    generatedAt: fmtDateTime(input.now, tz),
    tz,
    summary: {
      orders: valid.length,
      cancelled: cancelled.length,
      gross,
      paid,
      unpaid: round2(gross - paid),
      paidOrders: paidOrders.length,
      unpaidOrders: valid.length - paidOrders.length,
      itemsSold,
      avgTicket: valid.length ? round2(gross / valid.length) : 0,
      tables: tables.size,
      avgServiceMin: avg(valid.map((o) => minutes(o.createdAt, o.deliveredAt)).filter((x): x is number => x !== null)),
      avgStartMin: avg(valid.map((o) => minutes(o.createdAt, o.startedAt)).filter((x): x is number => x !== null)),
      firstOrder: valid.length ? fmtDateTime(valid[0].createdAt, tz) : "—",
      lastOrder: valid.length ? fmtDateTime(valid[valid.length - 1].createdAt, tz) : "—",
      busiestHour: busiest ? `${busiest.hour} (${busiest.orders} comande)` : "—",
      topProduct: byProduct[0] ? `${byProduct[0].product} (${byProduct[0].qty} pz)` : "—",
      waiterCalls: calls.filter((c) => c.kind === "cameriere").length,
      billCalls: calls.filter((c) => c.kind === "conto").length,
    },
    byCategory,
    byProduct,
    byHour,
    byTable,
    byDay,
    flavors: [...flavors.entries()].map(([flavor, scoops]) => ({ flavor, scoops })).sort((a, b) => b.scoops - a.scoops),
    milk: [...milk.entries()].map(([m, qty]) => ({ milk: m, qty })).sort((a, b) => b.qty - a.qty),
    orders: valid.map(orderRow),
    lines,
    cancelled: cancelled.map(orderRow),
    calls: calls.map((c) => ({
      date: fmtDate(c.at, tz),
      time: fmtTime(c.at, tz),
      table: c.tableId,
      kind: c.kind === "conto" ? "Richiesta conto" : "Chiamata cameriere",
      handled: !!c.done,
    })),
  };
}
