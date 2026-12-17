import { describe, expect, it } from "vitest";
import { MENU_ITEMS } from "@/data/menuData";
import { buildDetailedReport, resolvePeriod, zonedDateKey, zonedMidnight } from "@/lib/report";
import { INITIAL_STATE, reducer } from "@/lib/shop";
import type { CartLine, Order, StaffCall } from "@/lib/types";

const TZ = "Europe/Rome";
const at = (iso: string) => new Date(iso).getTime();

const line = (itemId: string, qty: number, unitPrice: number, options: CartLine["options"] = {}): CartLine => ({
  lineId: `${itemId}-${qty}`,
  itemId,
  name: MENU_ITEMS.find((m) => m.id === itemId)?.name ?? itemId,
  emoji: "",
  unitPrice,
  qty,
  options,
});

let seq = 0;
const order = (over: Partial<Order> & Pick<Order, "createdAt" | "lines">): Order => {
  seq += 1;
  const total = Math.round(over.lines.reduce((s, l) => s + l.unitPrice * l.qty, 0) * 100) / 100;
  return { id: `o${seq}`, code: String(seq).padStart(3, "0"), tableId: "1", updatedAt: over.createdAt, note: "", total, status: "consegnato", ...over };
};

describe("time zone helpers", () => {
  it("finds local midnight across DST changes", () => {
    // 29 Mar 2026: Italy switches to summer time (UTC+2); 25 Oct 2026 back to UTC+1.
    expect(new Date(zonedMidnight(2026, 3, 29, TZ)).toISOString()).toBe("2026-03-28T23:00:00.000Z");
    expect(new Date(zonedMidnight(2026, 3, 30, TZ)).toISOString()).toBe("2026-03-29T22:00:00.000Z");
    expect(new Date(zonedMidnight(2026, 10, 26, TZ)).toISOString()).toBe("2026-10-25T23:00:00.000Z");
  });

  it("uses the shop's calendar day, not UTC", () => {
    // 23:30 UTC on 7 Dec is already 8 Dec in Rome.
    expect(zonedDateKey(at("2026-12-07T23:30:00Z"), TZ)).toBe("2026-12-08");
  });
});

describe("resolvePeriod", () => {
  const now = at("2026-12-07T15:00:00Z"); // 16:00 in Rome

  it("today / yesterday / custom ranges", () => {
    const today = resolvePeriod("today", { now, tz: TZ })!;
    expect(new Date(today.from).toISOString()).toBe("2026-12-06T23:00:00.000Z");
    const yesterday = resolvePeriod("yesterday", { now, tz: TZ })!;
    expect(yesterday.to).toBe(today.from);
    expect(yesterday.to - yesterday.from).toBe(24 * 3600 * 1000);
    const custom = resolvePeriod("custom", { now, tz: TZ, fromDay: "2026-12-01", toDay: "2026-12-03" })!;
    expect(custom.to - custom.from).toBe(3 * 24 * 3600 * 1000);
  });

  it("'current' starts at the last closure", () => {
    const p = resolvePeriod("current", { now, tz: TZ, lastClosureAt: now - 3600_000 })!;
    expect(p.from).toBe(now - 3600_000);
  });

  it("rejects inverted or malformed custom ranges", () => {
    expect(resolvePeriod("custom", { now, tz: TZ, fromDay: "2026-12-05", toDay: "2026-12-01" })).toBeNull();
    expect(resolvePeriod("custom", { now, tz: TZ, fromDay: "ieri" })).toBeNull();
  });
});

describe("buildDetailedReport", () => {
  const day = resolvePeriod("custom", { now: at("2026-12-08T12:00:00Z"), tz: TZ, fromDay: "2026-12-07" })!;
  const orders: Order[] = [
    order({ createdAt: at("2026-12-07T07:10:00Z"), tableId: "2", lines: [line("espresso", 2, 1.2), line("cornetto-crema", 2, 1.5)], paid: true, paidAt: at("2026-12-07T07:40:00Z"), startedAt: at("2026-12-07T07:12:00Z"), deliveredAt: at("2026-12-07T07:20:00Z") }),
    order({ createdAt: at("2026-12-07T07:30:00Z"), tableId: "2", lines: [line("cappuccino", 1, 1.8, { milk: "Avena" })], paid: true }),
    order({ createdAt: at("2026-12-07T09:05:00Z"), tableId: "7", lines: [line("cornetto-crema", 1, 1.5)] }),
    order({ createdAt: at("2026-12-07T09:15:00Z"), tableId: "7", lines: [line("espresso", 1, 1.2)], status: "annullato", cancelReason: "doppione", cancelledBy: "banco" }),
    // Outside the period: must be ignored.
    order({ createdAt: at("2026-12-06T10:00:00Z"), lines: [line("espresso", 5, 1.2)], paid: true }),
  ];
  const calls: StaffCall[] = [{ id: "c1", tableId: "7", kind: "conto", at: at("2026-12-07T09:20:00Z"), done: true }];
  const r = buildDetailedReport({ orders, calls, period: day, menu: MENU_ITEMS, now: at("2026-12-08T12:00:00Z"), tz: TZ });

  it("totals: paid vs still to pay, cancelled excluded", () => {
    expect(r.summary.orders).toBe(3);
    expect(r.summary.cancelled).toBe(1);
    expect(r.summary.gross).toBe(8.7); // 5.40 + 1.80 + 1.50
    expect(r.summary.paid).toBe(7.2);
    expect(r.summary.unpaid).toBe(1.5);
    expect(r.summary.avgTicket).toBe(2.9);
    expect(r.summary.tables).toBe(2);
    expect(r.summary.itemsSold).toBe(6);
    expect(r.summary.billCalls).toBe(1);
  });

  it("service times from the recorded timestamps", () => {
    expect(r.summary.avgServiceMin).toBe(10);
    expect(r.summary.avgStartMin).toBe(2);
  });

  it("breakdowns by product, hour (Rome time) and table", () => {
    const cornetto = r.byProduct.find((p) => p.product.includes("Crema"))!;
    expect(cornetto.qty).toBe(3);
    expect(cornetto.revenue).toBe(4.5);
    expect(r.byHour.map((h) => h.hour)).toEqual(["08:00–09:00", "10:00–11:00"]);
    expect(r.byTable.map((t) => [t.table, t.gross, t.unpaid])).toEqual([["2", 7.2, 0], ["7", 1.5, 1.5]]);
    expect(r.milk).toEqual([{ milk: "Avena", qty: 1 }]);
  });

  it("lists every line and the cancelled orders", () => {
    expect(r.lines).toHaveLength(5); // includes the cancelled order's line
    expect(r.lines.find((l) => l.details.includes("Avena"))?.product).toBeTruthy();
    expect(r.cancelled).toHaveLength(1);
    expect(r.cancelled[0].cancelReason).toBe("doppione");
    expect(r.orders[0].time).toBe("08:10");
  });
});

describe("service timestamps in the reducer", () => {
  it("records when an order is started and delivered", () => {
    const base = { ...INITIAL_STATE, orders: [order({ createdAt: 1, lines: [line("espresso", 1, 1.2)], status: "inviato" })] };
    const id = base.orders[0].id;
    const started = reducer(base, { type: "setStatus", id, status: "in_preparazione" });
    expect(started.orders[0].startedAt).toBeGreaterThan(0);
    const delivered = reducer(started, { type: "setStatus", id, status: "consegnato" });
    expect(delivered.orders[0].deliveredAt).toBeGreaterThan(0);
    expect(delivered.orders[0].startedAt).toBe(started.orders[0].startedAt);
  });
});
