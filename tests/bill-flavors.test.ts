import { describe, expect, it } from "vitest";
import { evaluateCommand, type CommandContext } from "@/lib/commands";
import { buildReport, INITIAL_STATE, listFlavors, nextShare, reducer, tableDue, viewFor, type Action } from "@/lib/shop";
import type { ShopState } from "@/lib/types";

let n = 0;
const ctx = (over: Partial<CommandContext> = {}): CommandContext => ({
  isStaff: true,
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
  if (!out.ok) throw new Error(`${(cmd as { type: string }).type}: ${out.error}`);
  return apply(s, out.actions);
};
const tryRun = (s: ShopState, cmd: unknown, c = ctx()) => evaluateCommand(s, cmd, c);

/** Table 3 orders 2 espresso + 1 cappuccino, then later 1 more cornetto. */
function tableWithTwoOrders() {
  let s = run(INITIAL_STATE, { type: "placeOrder", tableId: "3", lines: [{ itemId: "espresso", qty: 2 }, { itemId: "cappuccino", qty: 1 }] }, ctx({ isStaff: false }));
  s = run(s, { type: "placeOrder", tableId: "3", lines: [{ itemId: "cornetto-crema", qty: 1 }] }, ctx({ isStaff: false, now: 2_000_000 }));
  return s;
}

describe("conto unico", () => {
  it("sums the orders of the same table placed at different times", () => {
    const s = tableWithTwoOrders();
    const total = s.orders.reduce((t, o) => t + o.total, 0);
    expect(s.orders).toHaveLength(2);
    expect(tableDue(s, "3")).toBeCloseTo(total, 2);
  });
});

describe("dividi per prodotto", () => {
  it("collects some pieces, and the order becomes paid when everything is paid", () => {
    let s = tableWithTwoOrders();
    const [first, second] = s.orders;
    const espresso = first.lines.find((l) => l.itemId === "espresso")!;
    const before = tableDue(s, "3");

    s = run(s, { type: "payLines", tableId: "3", items: [{ orderId: first.id, lineId: espresso.lineId, qty: 1 }] });
    expect(tableDue(s, "3")).toBeCloseTo(before - espresso.unitPrice, 2);
    expect(s.orders[0].paid).toBeFalsy();
    expect(buildReport(s).revenue).toBeCloseTo(espresso.unitPrice, 2);

    // Cannot pay the same piece twice.
    const again = tryRun(s, { type: "payLines", tableId: "3", items: [{ orderId: first.id, lineId: espresso.lineId, qty: 2 }] });
    expect(again.ok).toBe(false);

    // Pay the rest of the first order: it is now fully paid.
    const rest = first.lines.map((l) => ({ orderId: first.id, lineId: l.lineId, qty: l.itemId === "espresso" ? 1 : l.qty }));
    s = run(s, { type: "payLines", tableId: "3", items: rest });
    expect(s.orders[0].paid).toBe(true);
    expect(s.orders[0].paidQty).toBeUndefined();
    expect(tableDue(s, "3")).toBeCloseTo(second.total, 2);
  });

  it("refuses lines of another table", () => {
    const s = tableWithTwoOrders();
    const o = s.orders[0];
    expect(tryRun(s, { type: "payLines", tableId: "4", items: [{ orderId: o.id, lineId: o.lines[0].lineId, qty: 1 }] }).ok).toBe(false);
  });

  it("is staff only", () => {
    const s = tableWithTwoOrders();
    const o = s.orders[0];
    const out = tryRun(s, { type: "payLines", tableId: "3", items: [{ orderId: o.id, lineId: o.lines[0].lineId, qty: 1 }] }, ctx({ isStaff: false }));
    expect(out.ok).toBe(false);
  });
});

describe("alla romana", () => {
  it("divides in equal shares, the last one closes the bill to the cent", () => {
    let s = run(INITIAL_STATE, { type: "placeOrder", tableId: "5", lines: [{ itemId: "espresso", qty: 3 }] }, ctx({ isStaff: false }));
    const due = tableDue(s, "5");
    s = run(s, { type: "setSplit", tableId: "5", parts: 7 });
    let collected = 0;
    for (let i = 0; i < 7; i++) {
      collected += nextShare(s, "5");
      s = run(s, { type: "paySplitShare", tableId: "5" });
    }
    expect(Math.round(collected * 100) / 100).toBe(due);
    expect(s.orders[0].paid).toBe(true);
    expect(s.splits?.["5"]).toBeUndefined();
    expect(tableDue(s, "5")).toBe(0);
  });

  it("recomputes the share when someone orders more, and counts shares in the day closure", () => {
    let s = run(INITIAL_STATE, { type: "placeOrder", tableId: "6", lines: [{ itemId: "espresso", qty: 2 }] }, ctx({ isStaff: false }));
    const price = s.orders[0].total / 2;
    s = run(s, { type: "setSplit", tableId: "6", parts: 2 });
    s = run(s, { type: "paySplitShare", tableId: "6" }); // half of 2 espresso = 1 espresso
    expect(buildReport(s).revenue).toBeCloseTo(price, 2);
    s = run(s, { type: "placeOrder", tableId: "6", lines: [{ itemId: "espresso", qty: 2 }] }, ctx({ isStaff: false, now: 3_000_000 }));
    expect(nextShare(s, "6")).toBeCloseTo(3 * price, 2); // one share left: everything still due
    // Someone joins: 3 people now, 2 shares left
    s = run(s, { type: "setSplit", tableId: "6", parts: 3 });
    expect(nextShare(s, "6")).toBeCloseTo(1.5 * price, 2);
    // Cannot cancel once shares were collected, nor go below the paid shares.
    expect(tryRun(s, { type: "setSplit", tableId: "6", parts: null }).ok).toBe(false);
    expect(tryRun(s, { type: "setSplit", tableId: "6", parts: 1 }).ok).toBe(false);
  });

  it("customers only see their own table's split", () => {
    let s = run(INITIAL_STATE, { type: "placeOrder", tableId: "7", lines: [{ itemId: "espresso", qty: 2 }] }, ctx({ isStaff: false }));
    s = run(s, { type: "setSplit", tableId: "7", parts: 2 });
    expect(viewFor(s, { staff: false, table: "7" }).splits?.["7"]?.parts).toBe(2);
    expect(viewFor(s, { staff: false, table: "8" }).splits).toBeUndefined();
  });
});

describe("gusti del giorno", () => {
  it("adds a new flavour that customers can order, and keeps its name on the order", () => {
    let s = run(INITIAL_STATE, { type: "addFlavor", name: "Zabaione", note: "Con Marsala", swatch: "#F2E27A" });
    const zab = listFlavors(s).find((f) => f.name === "Zabaione")!;
    expect(zab.id).toBe("gusto-zabaione");
    s = run(s, { type: "placeOrder", tableId: "2", lines: [{ itemId: "cono-piccolo", qty: 1, options: { flavors: [zab.id] } }] }, ctx({ isStaff: false }));
    expect(s.orders[0].lines[0].options.flavorNames).toEqual(["Zabaione"]);

    // Removing it later does not break the old order, and it cannot be ordered any more.
    s = run(s, { type: "removeFlavor", id: zab.id });
    expect(listFlavors(s).some((f) => f.id === zab.id)).toBe(false);
    expect(s.orders[0].lines[0].options.flavorNames).toEqual(["Zabaione"]);
    const again = tryRun(s, { type: "placeOrder", tableId: "2", lines: [{ itemId: "cono-piccolo", qty: 1, options: { flavors: [zab.id] } }] }, ctx({ isStaff: false, now: 9_000_000 }));
    expect(again.ok).toBe(false);
  });

  it("rejects duplicates and empty names, and is staff only", () => {
    expect(tryRun(INITIAL_STATE, { type: "addFlavor", name: "pistacchio di bronte" }).ok).toBe(false);
    expect(tryRun(INITIAL_STATE, { type: "addFlavor", name: "  " }).ok).toBe(false);
    expect(tryRun(INITIAL_STATE, { type: "addFlavor", name: "Menta" }, ctx({ isStaff: false })).ok).toBe(false);
  });

  it("a sold-out flavour of the day cannot be ordered", () => {
    let s = run(INITIAL_STATE, { type: "set", id: "gusto-fragola", available: false });
    const order = { type: "placeOrder", tableId: "2", lines: [{ itemId: "cono-piccolo", qty: 1, options: { flavors: ["gusto-fragola"] } }] };
    expect(tryRun(s, order, ctx({ isStaff: false })).ok).toBe(false);
    s = run(s, { type: "set", id: "gusto-fragola", available: true });
    expect(tryRun(s, order, ctx({ isStaff: false })).ok).toBe(true);
  });
});
