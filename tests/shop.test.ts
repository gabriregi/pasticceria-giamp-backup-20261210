import { describe, expect, it } from "vitest";
import { evaluateCommand, MAX_PENDING_PER_TABLE, ORDER_COOLDOWN_MS, type CommandContext } from "@/lib/commands";
import { buildReport, INITIAL_STATE, normalizeState, reducer, viewFor, type Action } from "@/lib/shop";
import { getItem } from "@/data/menuData";
import type { ShopState } from "@/lib/types";

let n = 0;
const ctx = (over: Partial<CommandContext> = {}): CommandContext => ({
  isStaff: false,
  keyOk: () => true,
  demo: true,
  tables: 15,
  now: 1_000_000,
  newId: (p) => `${p}${++n}`,
  ...over,
});

const apply = (s: ShopState, actions: Action[]) => actions.reduce(reducer, s);
const run = (s: ShopState, cmd: unknown, c = ctx()) => {
  const out = evaluateCommand(s, cmd, c);
  return { out, state: out.ok ? apply(s, out.actions) : s };
};
const order = (tableId = "3", itemId = "espresso", qty = 1) => ({
  type: "placeOrder",
  tableId,
  lines: [{ itemId, qty }],
});

describe("placeOrder", () => {
  it("recomputes the price on the server and ignores client prices", () => {
    const { out, state } = run(INITIAL_STATE, {
      ...order(),
      lines: [{ itemId: "espresso", qty: 2, unitPrice: 0.01 }],
    });
    expect(out.ok).toBe(true);
    expect(state.orders[0].total).toBe(Math.round(getItem("espresso")!.price * 2 * 100) / 100);
    expect(state.orders[0].code).toBe("001");
  });

  it("rejects an invalid table and a missing key", () => {
    expect(run(INITIAL_STATE, order("99")).out.ok).toBe(false);
    const r = run(INITIAL_STATE, order(), ctx({ keyOk: () => false }));
    expect(r.out.ok).toBe(false);
  });

  it("rejects empty and absurd orders", () => {
    expect(run(INITIAL_STATE, { type: "placeOrder", tableId: "1", lines: [] }).out.ok).toBe(false);
    expect(run(INITIAL_STATE, order("1", "espresso", 9999)).out.ok).toBe(false);
    expect(run(INITIAL_STATE, order("1", "nonexistent")).out.ok).toBe(false);
  });

  it("applies a per-table cooldown", () => {
    const first = run(INITIAL_STATE, order(), ctx({ now: 1_000_000 }));
    const second = evaluateCommand(first.state, order(), ctx({ now: 1_000_000 + 1000 }));
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.reason).toBe("rate");
    const later = evaluateCommand(first.state, order(), ctx({ now: 1_000_000 + ORDER_COOLDOWN_MS + 1 }));
    expect(later.ok).toBe(true);
  });

  it("caps pending orders per table", () => {
    let s = INITIAL_STATE;
    for (let i = 0; i < MAX_PENDING_PER_TABLE; i++) {
      s = run(s, order(), ctx({ now: 1_000_000 + i * (ORDER_COOLDOWN_MS + 1) })).state;
    }
    const out = evaluateCommand(s, order(), ctx({ now: 1_000_000 + 10 * (ORDER_COOLDOWN_MS + 1) }));
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.reason).toBe("too_many");
  });

  it("blocks sold-out items and decrements stock, restoring it on cancel", () => {
    let s = reducer(INITIAL_STATE, { type: "set", id: "espresso", available: false });
    expect(run(s, order()).out.ok).toBe(false);

    s = reducer(INITIAL_STATE, { type: "setStock", id: "espresso", qty: 2 });
    expect(run(s, order("1", "espresso", 3)).out.ok).toBe(false);
    s = run(s, order("1", "espresso", 2)).state;
    expect(s.stock.espresso).toBe(0);
    const orderId = s.orders[0].id;
    s = reducer(s, { type: "cancelOrder", id: orderId, by: "banco", reason: "test" });
    expect(s.stock.espresso).toBe(2);
    expect(s.orders[0].status).toBe("annullato");
  });
});

describe("authorization", () => {
  it("staff commands need staff", () => {
    for (const type of ["toggle", "setStatus", "setPaid", "closeDay", "archiveDelivered", "resetMorning"]) {
      const out = evaluateCommand(INITIAL_STATE, { type, id: "espresso", ids: [] }, ctx());
      expect(out.ok).toBe(false);
      if (!out.ok) expect(out.status).toBe(401);
    }
  });

  it("customers can cancel only an own, still-sent order", () => {
    let s = run(INITIAL_STATE, order("3")).state;
    const id = s.orders[0].id;
    expect(evaluateCommand(s, { type: "cancelOrder", id, tableId: "4" }, ctx()).ok).toBe(false);
    s = reducer(s, { type: "setStatus", id, status: "in_preparazione" });
    expect(evaluateCommand(s, { type: "cancelOrder", id, tableId: "3" }, ctx()).ok).toBe(false);
    expect(evaluateCommand(s, { type: "cancelOrder", id }, ctx({ isStaff: true })).ok).toBe(true);
  });

  it("resetDemo is refused outside demo mode", () => {
    expect(evaluateCommand(INITIAL_STATE, { type: "resetDemo" }, ctx({ isStaff: true, demo: false })).ok).toBe(false);
  });
});

describe("payments and archive", () => {
  it("archives only delivered AND paid orders; unarchive restores", () => {
    let s = run(INITIAL_STATE, order("1")).state;
    const id = s.orders[0].id;
    s = reducer(s, { type: "setStatus", id, status: "consegnato" });
    s = reducer(s, { type: "archiveDelivered" });
    expect(s.orders[0].archived).toBeFalsy();
    s = reducer(s, { type: "setPaid", ids: [id], paid: true });
    s = reducer(s, { type: "archiveDelivered" });
    expect(s.orders[0].archived).toBe(true);
    s = reducer(s, { type: "unarchive", id });
    expect(s.orders[0].archived).toBe(false);
  });

  it("can undo a payment", () => {
    let s = run(INITIAL_STATE, order("1")).state;
    const id = s.orders[0].id;
    s = reducer(s, { type: "setPaid", ids: [id], paid: true });
    expect(s.orders[0].paid).toBe(true);
    s = reducer(s, { type: "setPaid", ids: [id], paid: false });
    expect(s.orders[0].paid).toBe(false);
  });

  it("does not pay cancelled orders", () => {
    let s = run(INITIAL_STATE, order("1")).state;
    const id = s.orders[0].id;
    s = reducer(s, { type: "cancelOrder", id, by: "banco" });
    s = reducer(s, { type: "setPaid", ids: [id], paid: true });
    expect(s.orders[0].paid).toBeFalsy();
  });
});

describe("closeDay / report", () => {
  it("sums revenue of paid orders only and excludes cancelled", () => {
    let s = INITIAL_STATE;
    for (let i = 0; i < 3; i++) s = run(s, order(String(i + 1))).state;
    const [a, b, c] = s.orders.map((o) => o.id);
    s = reducer(s, { type: "setPaid", ids: [a], paid: true });
    s = reducer(s, { type: "cancelOrder", id: c, by: "banco" });
    const report = buildReport(s);
    const price = getItem("espresso")!.price;
    expect(report.revenue).toBeCloseTo(price, 2);
    expect(b).toBeTruthy();
    const out = evaluateCommand(s, { type: "closeDay" }, ctx({ isStaff: true }));
    expect(out.ok).toBe(true);
    s = apply(s, out.ok ? out.actions : []);
    expect(s.closures).toHaveLength(1);
    expect(s.orders.find((o) => o.id === c)?.archived).toBe(true);
    expect(s.orders.find((o) => o.id === b)?.archived).toBeFalsy();
  });
});

describe("viewFor (privacy)", () => {
  it("hides closures from customers and other tables' details", () => {
    let s = run(INITIAL_STATE, order("1")).state;
    s = run(s, order("2"), ctx({ now: 5_000_000 })).state;
    s = { ...s, closures: [{ id: "d", at: 1, revenue: 99 } as never] };
    const mine = viewFor(s, { staff: false, table: "1" });
    expect(mine.closures).toHaveLength(0);
    const other = mine.orders.find((o) => o.tableId === "2");
    expect(other?.lines ?? []).toHaveLength(0);
    expect(viewFor(s, { staff: true }).closures).toHaveLength(1);
  });
});

describe("normalizeState", () => {
  it("rejects garbage and upgrades legacy shapes", () => {
    expect(normalizeState(null)).toBeNull();
    expect(normalizeState("x")).toBeNull();
    const up = normalizeState({ rev: 7, availability: { espresso: false }, orders: [] });
    expect(up).not.toBeNull();
    expect(up!.version).toBe(INITIAL_STATE.version);
    expect(up!.availability.espresso).toBe(false);
    expect(up!.stock).toEqual({});
    expect(up!.rev).toBe(7);
    expect(normalizeState({ availability: {}, orders: [] })).toBeNull();
  });
});

describe("prune", () => {
  it("drops old archived orders only", () => {
    let s = run(INITIAL_STATE, order("1")).state;
    const id = s.orders[0].id;
    s = { ...s, orders: s.orders.map((o) => ({ ...o, archived: true, updatedAt: 0 })) };
    expect(reducer(s, { type: "prune", now: 8 * 86_400_000 }).orders).toHaveLength(0);
    expect(reducer(s, { type: "prune", now: 1000 }).orders.map((o) => o.id)).toEqual([id]);
  });
});
