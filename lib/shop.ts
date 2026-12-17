/**
 * Pure shop logic shared by the server (source of truth) and the browser (optimistic updates).
 * No I/O in here: everything is deterministic given the state and the action.
 */

import { GELATO_FLAVORS, MENU_ITEMS, PANNA_PRICE, PLANT_MILK_SURCHARGE } from "@/data/menuData";
import {
  STATE_VERSION,
  type CartLine,
  type DayClosure,
  type GelatoFlavor,
  type LineOptions,
  type MenuEdit,
  type MenuItem,
  type Order,
  type OrderStatus,
  type ShopState,
  type StaffCall,
  type TableSplit,
} from "@/lib/types";

export const round2 = (n: number) => Math.round(n * 100) / 100;

export const INITIAL_STATE: ShopState = {
  version: STATE_VERSION,
  epoch: "",
  rev: 0,
  seq: 0,
  availability: {},
  stock: {},
  orders: [],
  calls: [],
  closures: [],
  menuEdits: {},
  customItems: [],
};

const DAY = 24 * 60 * 60 * 1000;
export const ARCHIVE_RETENTION_MS = 7 * DAY;
export const MAX_CLOSURES = 60;

// ── Menu ─────────────────────────────────────────────────────────────

export function applyEdit(item: MenuItem, edit: MenuEdit): MenuItem {
  const out: Record<string, unknown> = { ...item };
  for (const [key, value] of Object.entries(edit)) {
    if (value === undefined) continue;
    if (value === null) delete out[key];
    else out[key] = value;
  }
  return out as unknown as MenuItem;
}

/** Built-in items + custom items, with the staff's edits applied. */
export function buildMenu(state: Pick<ShopState, "menuEdits" | "customItems">): MenuItem[] {
  return [...MENU_ITEMS, ...state.customItems].map((i) => {
    const edit = state.menuEdits[i.id];
    return edit ? applyEdit(i, edit) : i;
  });
}

const isPlantMilk = (m?: string) => m === "Soia" || m === "Avena";

/** Authoritative unit price for an item + options (the server never trusts the client's price). */
export function unitPriceFor(item: MenuItem, options: LineOptions) {
  let price = item.price;
  if (item.hasMilk && isPlantMilk(options.milk)) price += PLANT_MILK_SURCHARGE;
  if (item.customization === "gelato" && options.panna) price += PANNA_PRICE;
  return round2(price);
}

// ── Availability ─────────────────────────────────────────────────────

/** Availability map where sold-out stock (0 pieces left) also counts as unavailable. */
export function effectiveAvailability(state: Pick<ShopState, "availability" | "stock">): Record<string, boolean> {
  const out = { ...state.availability };
  for (const [id, qty] of Object.entries(state.stock)) if (qty <= 0) out[id] = false;
  return out;
}

export const isAvailableIn = (availability: Record<string, boolean>, id: string) => availability[id] !== false;

export function lineIsAvailable(availability: Record<string, boolean>, line: Pick<CartLine, "itemId" | "options">) {
  if (!isAvailableIn(availability, line.itemId)) return false;
  return (line.options.flavors ?? []).every((f) => isAvailableIn(availability, f));
}

export const knownToggleIds = (menu: MenuItem[], flavors: GelatoFlavor[] = GELATO_FLAVORS) =>
  new Set([...menu.map((i) => i.id), ...flavors.map((f) => f.id)]);

// ── Gelato flavours ──────────────────────────────────────────────────

/** The shop's current flavour list (the default one until the staff changes it). */
export const listFlavors = (state: Pick<ShopState, "flavors">): GelatoFlavor[] => state.flavors ?? GELATO_FLAVORS;

export const MAX_FLAVORS = 40;

// ── Bill: what is paid and what is still due ─────────────────────────

/** Money already collected for one order (whole order, or the pieces paid with "dividi per prodotto"). */
export function paidValue(o: Order): number {
  if (o.status === "annullato") return 0;
  if (o.paid) return o.total;
  if (!o.paidQty) return 0;
  return round2(o.lines.reduce((s, l) => s + Math.min(o.paidQty?.[l.lineId] ?? 0, l.qty) * l.unitPrice, 0));
}

/** Pieces of a line still to pay. */
export const unpaidQty = (o: Order, lineId: string) => {
  const line = o.lines.find((l) => l.lineId === lineId);
  if (!line || o.paid || o.status === "annullato") return 0;
  return Math.max(0, line.qty - (o.paidQty?.[lineId] ?? 0));
};

/** Orders of a table that still have something to pay. */
export const unpaidOrdersOf = (orders: Order[], tableId: string) =>
  orders.filter((o) => o.tableId === tableId && o.status !== "annullato" && !o.paid);

/** What the table still has to pay: unpaid orders, minus pieces paid per product and "alla romana" shares. */
export function tableDue(state: Pick<ShopState, "orders" | "splits">, tableId: string): number {
  const open = unpaidOrdersOf(state.orders, tableId);
  const due = open.reduce((s, o) => s + o.total - paidValue(o), 0);
  const shares = (state.splits?.[tableId]?.paid ?? []).reduce((s, x) => s + x, 0);
  return Math.max(0, round2(due - shares));
}

/** Amount of the next "alla romana" share (the last share takes the exact remainder, so cents never get lost). */
export function nextShare(state: Pick<ShopState, "orders" | "splits">, tableId: string): number {
  const split = state.splits?.[tableId];
  const due = tableDue(state, tableId);
  if (!split) return due;
  const left = split.parts - split.paid.length;
  return left <= 1 ? due : round2(due / left);
}

/** Drops "alla romana" splits of tables that have nothing left to pay. */
function pruneSplits(state: ShopState): ShopState {
  if (!state.splits) return state;
  const splits = { ...state.splits };
  let changed = false;
  for (const t of Object.keys(splits)) {
    if (unpaidOrdersOf(state.orders, t).length === 0) {
      delete splits[t];
      changed = true;
    }
  }
  return changed ? { ...state, splits } : state;
}

// ── Reducer ──────────────────────────────────────────────────────────

export type Action =
  | { type: "set"; id: string; available: boolean }
  | { type: "toggle"; id: string }
  | { type: "resetMorning" }
  | { type: "setStock"; id: string; qty: number | null }
  | { type: "placeOrder"; order: Omit<Order, "code"> }
  | { type: "setStatus"; id: string; status: OrderStatus }
  | { type: "cancelOrder"; id: string; by: "cliente" | "banco"; reason?: string }
  | { type: "setPaid"; ids: string[]; paid: boolean }
  | { type: "payLines"; items: { orderId: string; lineId: string; qty: number }[]; at: number }
  | { type: "setSplit"; tableId: string; parts: number | null; at: number }
  | { type: "paySplitShare"; tableId: string; amount: number; at: number }
  | { type: "addFlavor"; flavor: GelatoFlavor }
  | { type: "removeFlavor"; id: string }
  | { type: "archiveDelivered" }
  | { type: "unarchive"; id: string }
  | { type: "addCall"; call: StaffCall }
  | { type: "resolveCall"; id: string }
  | { type: "closeDay"; closure: DayClosure }
  | { type: "editMenu"; id: string; edit: MenuEdit }
  | { type: "addItem"; item: MenuItem }
  | { type: "removeItem"; id: string }
  | { type: "prune"; now: number }
  | { type: "resetDemo" };

const mapOrder = (state: ShopState, id: string, fn: (o: Order) => Order): ShopState => ({
  ...state,
  orders: state.orders.map((o) => (o.id === id ? fn(o) : o)),
});

export function reducer(state: ShopState, action: Action): ShopState {
  switch (action.type) {
    case "toggle": {
      const current = state.availability[action.id] !== false;
      return { ...state, availability: { ...state.availability, [action.id]: !current } };
    }
    case "set":
      return { ...state, availability: { ...state.availability, [action.id]: action.available } };
    case "resetMorning":
      return { ...state, availability: {}, stock: {} };
    case "setStock": {
      const stock = { ...state.stock };
      if (action.qty === null) delete stock[action.id];
      else stock[action.id] = Math.max(0, Math.floor(action.qty));
      return { ...state, stock };
    }
    case "placeOrder": {
      const stock = { ...state.stock };
      for (const l of action.order.lines) {
        if (stock[l.itemId] !== undefined) stock[l.itemId] = Math.max(0, stock[l.itemId] - l.qty);
      }
      const order: Order = { ...action.order, code: String(state.seq + 1).padStart(3, "0") };
      return { ...state, seq: state.seq + 1, stock, orders: [...state.orders, order] };
    }
    case "setStatus":
      return mapOrder(state, action.id, (o) => {
        if (o.status === "annullato") return o;
        const now = Date.now();
        return {
          ...o,
          status: action.status,
          updatedAt: now,
          startedAt: action.status === "in_preparazione" ? (o.startedAt ?? now) : o.startedAt,
          deliveredAt: action.status === "consegnato" ? (o.deliveredAt ?? now) : action.status === "inviato" ? undefined : o.deliveredAt,
        };
      });
    case "cancelOrder": {
      const target = state.orders.find((o) => o.id === action.id);
      if (!target || target.status === "annullato") return state;
      // Give the pieces back to the stock (only for items that track stock).
      const stock = { ...state.stock };
      for (const l of target.lines) if (stock[l.itemId] !== undefined) stock[l.itemId] += l.qty;
      return pruneSplits({
        ...mapOrder(state, action.id, (o) => ({
          ...o,
          status: "annullato",
          cancelledBy: action.by,
          cancelReason: action.reason,
          updatedAt: Date.now(),
        })),
        stock,
      });
    }
    case "setPaid":
      return pruneSplits({
        ...state,
        orders: state.orders.map((o) =>
          action.ids.includes(o.id) && o.status !== "annullato"
            ? { ...o, paid: action.paid, paidAt: action.paid ? Date.now() : undefined, paidQty: undefined, updatedAt: Date.now() }
            : o,
        ),
      });
    case "payLines": {
      const byOrder = new Map<string, { lineId: string; qty: number }[]>();
      for (const it of action.items) byOrder.set(it.orderId, [...(byOrder.get(it.orderId) ?? []), it]);
      return pruneSplits({
        ...state,
        orders: state.orders.map((o) => {
          const items = byOrder.get(o.id);
          if (!items || o.paid || o.status === "annullato") return o;
          const paidQty = { ...o.paidQty };
          for (const it of items) {
            const line = o.lines.find((l) => l.lineId === it.lineId);
            if (line) paidQty[it.lineId] = Math.min(line.qty, (paidQty[it.lineId] ?? 0) + Math.max(0, it.qty));
          }
          const done = o.lines.every((l) => (paidQty[l.lineId] ?? 0) >= l.qty);
          return done
            ? { ...o, paid: true, paidAt: action.at, paidQty: undefined, updatedAt: action.at }
            : { ...o, paidQty, updatedAt: action.at };
        }),
      });
    }
    case "setSplit": {
      const splits = { ...state.splits };
      if (action.parts === null) delete splits[action.tableId];
      else splits[action.tableId] = { parts: action.parts, paid: splits[action.tableId]?.paid ?? [], startedAt: splits[action.tableId]?.startedAt ?? action.at };
      return { ...state, splits };
    }
    case "paySplitShare": {
      const split = state.splits?.[action.tableId];
      if (!split) return state;
      const paid = [...split.paid, action.amount];
      if (paid.length < split.parts) return { ...state, splits: { ...state.splits, [action.tableId]: { ...split, paid } } };
      // Last share collected: the whole table is paid.
      const orders = state.orders.map((o) =>
        o.tableId === action.tableId && o.status !== "annullato" && !o.paid
          ? { ...o, paid: true, paidAt: action.at, paidQty: undefined, updatedAt: action.at }
          : o,
      );
      const splits = { ...state.splits };
      delete splits[action.tableId];
      return { ...state, orders, splits };
    }
    case "addFlavor":
      return { ...state, flavors: [...listFlavors(state), action.flavor] };
    case "removeFlavor": {
      const availability = { ...state.availability };
      delete availability[action.id];
      return { ...state, availability, flavors: listFlavors(state).filter((f) => f.id !== action.id) };
    }
    case "archiveDelivered":
      // Only delivered AND paid orders are archived; unpaid ones stay in "Da pagare in cassa".
      return {
        ...state,
        orders: state.orders.map((o) => (o.status === "consegnato" && o.paid ? { ...o, archived: true } : o)),
      };
    case "unarchive":
      return mapOrder(state, action.id, (o) => ({ ...o, archived: false, updatedAt: Date.now() }));
    case "addCall":
      return { ...state, calls: [...state.calls, action.call] };
    case "resolveCall":
      return { ...state, calls: state.calls.map((c) => (c.id === action.id ? { ...c, done: true } : c)) };
    case "closeDay":
      return {
        ...state,
        closures: [...state.closures, action.closure].slice(-MAX_CLOSURES),
        orders: state.orders.map((o) =>
          (o.status === "consegnato" && o.paid) || o.status === "annullato" ? { ...o, archived: true } : o,
        ),
      };
    case "editMenu":
      return { ...state, menuEdits: { ...state.menuEdits, [action.id]: { ...state.menuEdits[action.id], ...action.edit } } };
    case "addItem":
      return { ...state, customItems: [...state.customItems, action.item] };
    case "removeItem": {
      const menuEdits = { ...state.menuEdits };
      const stock = { ...state.stock };
      const availability = { ...state.availability };
      delete menuEdits[action.id];
      delete stock[action.id];
      delete availability[action.id];
      return {
        ...state,
        menuEdits,
        stock,
        availability,
        customItems: state.customItems.filter((i) => i.id !== action.id),
      };
    }
    case "prune": {
      const cutoff = action.now - ARCHIVE_RETENTION_MS;
      const callCutoff = action.now - DAY;
      const orders = state.orders.filter((o) => !(o.archived && o.updatedAt < cutoff));
      const calls = state.calls.filter((c) => c.at >= callCutoff);
      if (orders.length === state.orders.length && calls.length === state.calls.length) return state;
      return { ...state, orders, calls };
    }
    case "resetDemo":
      return {
        ...INITIAL_STATE,
        epoch: state.epoch,
        rev: state.rev,
        menuEdits: state.menuEdits,
        customItems: state.customItems,
        flavors: state.flavors,
      };
  }
}

// ── Persistence / migration ──────────────────────────────────────────

const isRecord = (v: unknown): v is Record<string, never> => !!v && typeof v === "object" && !Array.isArray(v);

/** Accepts any stored shape (including the v1 one) and returns a valid current state, or null. */
export function normalizeState(raw: unknown): ShopState | null {
  if (!isRecord(raw)) return null;
  const s = raw as Partial<ShopState>;
  if (typeof s.rev !== "number" || !Array.isArray(s.orders) || !isRecord(s.availability)) return null;
  return {
    version: STATE_VERSION,
    epoch: typeof s.epoch === "string" ? s.epoch : "",
    rev: s.rev,
    seq: typeof s.seq === "number" ? s.seq : 0,
    availability: s.availability,
    stock: isRecord(s.stock) ? s.stock : {},
    orders: s.orders,
    calls: Array.isArray(s.calls) ? s.calls : [],
    closures: Array.isArray(s.closures) ? s.closures : [],
    menuEdits: isRecord(s.menuEdits) ? s.menuEdits : {},
    customItems: Array.isArray(s.customItems) ? s.customItems : [],
    ...(Array.isArray(s.flavors) ? { flavors: s.flavors } : {}),
    ...(isRecord(s.splits) ? { splits: s.splits as Record<string, TableSplit> } : {}),
  };
}

// ── Reports ──────────────────────────────────────────────────────────

/** Summary of everything since the last "chiusura giornata". */
export function buildReport(state: ShopState): Omit<DayClosure, "id" | "at"> {
  const from = state.closures.length ? state.closures[state.closures.length - 1].at : 0;
  const scoped = state.orders.filter((o) => o.createdAt > from);
  const valid = scoped.filter((o) => o.status !== "annullato");
  const paid = valid.filter((o) => o.paid);
  // Money collected: paid orders, pieces paid per product, and "alla romana" shares of splits still open.
  const shares = Object.values(state.splits ?? {}).reduce((s, sp) => s + sp.paid.reduce((t, x) => t + x, 0), 0);
  const collected = valid.reduce((s, o) => s + paidValue(o), 0) + shares;
  const total = valid.reduce((s, o) => s + o.total, 0);

  const qty = new Map<string, number>();
  for (const o of valid) for (const l of o.lines) qty.set(l.name, (qty.get(l.name) ?? 0) + l.qty);

  return {
    from,
    revenue: round2(collected),
    unpaid: round2(total - collected),
    orders: valid.length,
    paidOrders: paid.length,
    cancelled: scoped.length - valid.length,
    items: [...qty.entries()]
      .map(([name, q]) => ({ name, qty: q }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 10),
  };
}

// ── What each kind of viewer may see ─────────────────────────────────

export interface Viewer {
  staff: boolean;
  /** Table the viewer proved to be sitting at (valid key), if any. */
  table?: string;
}

/**
 * Staff see everything. Customers only see their own table's orders; other tables' orders are reduced to
 * an anonymous "someone is waiting" marker (enough to estimate the queue), and revenue is never exposed.
 */
export function viewFor(state: ShopState, viewer: Viewer): ShopState {
  if (viewer.staff) return state;
  const orders: Order[] = [];
  for (const o of state.orders) {
    if (viewer.table && o.tableId === viewer.table) {
      if (!o.archived) orders.push(o);
    } else if (o.status === "inviato" || o.status === "in_preparazione") {
      orders.push({
        id: o.id,
        code: "",
        tableId: "",
        createdAt: o.createdAt,
        updatedAt: o.updatedAt,
        lines: [],
        note: "",
        total: 0,
        status: o.status,
      });
    }
  }
  return {
    ...state,
    orders,
    calls: viewer.table ? state.calls.filter((c) => c.tableId === viewer.table && !c.done) : [],
    closures: [],
    splits: viewer.table && state.splits?.[viewer.table] ? { [viewer.table]: state.splits[viewer.table] } : undefined,
  };
}

/** Rough wait estimate in minutes for a customer's order, from how many orders are ahead of it. */
export function estimateWaitMin(orders: Order[], order: Order) {
  if (order.status !== "inviato" && order.status !== "in_preparazione") return null;
  const ahead = orders.filter(
    (o) =>
      o.id !== order.id &&
      (o.status === "inviato" || o.status === "in_preparazione") &&
      o.createdAt < order.createdAt,
  ).length;
  const base = order.status === "in_preparazione" ? 3 : 5;
  return Math.min(30, base + ahead * 2);
}
