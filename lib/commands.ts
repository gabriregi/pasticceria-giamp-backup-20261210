/**
 * Server-side command validation. The browser sends *commands* (what it wants); this module checks who is
 * asking, validates every field, recomputes prices from the menu and returns the reducer actions to apply.
 * Pure (no I/O) so it can be unit-tested.
 */

import { ALLERGEN_IDS } from "@/data/allergens";
import { MILK_OPTIONS, SUGAR_OPTIONS, TEMPERATURE_OPTIONS } from "@/data/menuData";
import {
  buildMenu,
  buildReport,
  effectiveAvailability,
  isAvailableIn,
  knownToggleIds,
  listFlavors,
  MAX_FLAVORS,
  nextShare,
  round2,
  tableDue,
  unpaidOrdersOf,
  unpaidQty,
  unitPriceFor,
  type Action,
} from "@/lib/shop";
import type {
  CallKind,
  CartLine,
  CategoryId,
  GelatoFlavor,
  LineOptions,
  MenuEdit,
  MenuItem,
  OrderStatus,
  ShopState,
  StaffGroupId,
} from "@/lib/types";

export interface WireLine {
  lineId?: string;
  itemId: string;
  qty: number;
  options?: LineOptions;
}

export type Command =
  | { type: "set"; id: string; available: boolean }
  | { type: "toggle"; id: string }
  | { type: "resetMorning" }
  | { type: "setStock"; id: string; qty: number | null }
  | { type: "setStatus"; id: string; status: OrderStatus }
  | { type: "cancelOrder"; id: string; reason?: string; tableId?: string; key?: string }
  | { type: "setPaid"; ids: string[]; paid: boolean }
  | { type: "payLines"; tableId: string; items: { orderId: string; lineId: string; qty: number }[] }
  | { type: "setSplit"; tableId: string; parts: number | null }
  | { type: "paySplitShare"; tableId: string }
  | { type: "addFlavor"; name: string; note?: string; swatch?: string }
  | { type: "removeFlavor"; id: string }
  | { type: "archiveDelivered" }
  | { type: "unarchive"; id: string }
  | { type: "resolveCall"; id: string }
  | { type: "closeDay" }
  | { type: "editMenu"; id: string; edit: MenuEdit }
  | { type: "addItem"; item: Partial<MenuItem> }
  | { type: "removeItem"; id: string }
  | { type: "resetDemo" }
  | { type: "placeOrder"; tableId: string; key?: string; lines: WireLine[]; note?: string }
  | { type: "callStaff"; tableId: string; key?: string; kind: CallKind };

export interface CommandContext {
  isStaff: boolean;
  keyOk: (tableId: string, key?: string) => boolean;
  /** Demo mode (never true in production): enables "reset demo". */
  demo: boolean;
  tables: number;
  now: number;
  newId: (prefix: string) => string;
}

export type FailReason =
  | "unavailable"
  | "stock"
  | "empty"
  | "invalid"
  | "rate"
  | "too_many"
  | "forbidden"
  | "table"
  | "paid"
  | "state";

export type CommandOutcome =
  | { ok: true; actions: Action[]; orderId?: string }
  | { ok: false; status: number; reason: FailReason; error: string; lineIds?: string[]; retryAfterSec?: number };

const fail = (status: number, reason: FailReason, error: string, extra: Partial<CommandOutcome & { ok: false }> = {}) =>
  ({ ok: false, status, reason, error, ...extra }) as CommandOutcome;

// ── limits ───────────────────────────────────────────────────────────

export const ORDER_COOLDOWN_MS = 15_000;
export const MAX_PENDING_PER_TABLE = 3;
const MAX_LINES = 30;
const MAX_QTY = 20;
const MAX_NOTE = 200;
const MAX_STOCK = 999;

const STAFF_GROUP_FOR: Record<CategoryId, StaffGroupId> = {
  caffetteria: "bevande",
  brioche: "brioche",
  mignon: "pasticcini",
  gelateria: "formati",
};
const CATEGORY_IDS = new Set<string>(Object.keys(STAFF_GROUP_FOR));

const STATUSES = new Set<string>(["inviato", "in_preparazione", "consegnato"]);

// ── helpers ──────────────────────────────────────────────────────────

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);
const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 80;

/** Validates a partial menu edit coming from the staff editor. Empty optional strings clear the override. */
export function sanitizeEdit(raw: unknown): MenuEdit | null {
  if (!isObj(raw)) return null;
  const out: MenuEdit = {};

  if ("name" in raw) {
    const v = str(raw.name, 60);
    if (!v) return null;
    out.name = v;
  }
  if ("description" in raw) out.description = str(raw.description, 200) ?? "";
  for (const key of ["nameEn", "descriptionEn", "tag"] as const) {
    if (key in raw) out[key] = str(raw[key], key === "descriptionEn" ? 200 : 60) || null;
  }
  if ("price" in raw) {
    const p = Number(raw.price);
    if (!Number.isFinite(p) || p < 0 || p > 500) return null;
    out.price = round2(p);
  }
  if ("emoji" in raw) {
    const v = str(raw.emoji, 8);
    if (!v) return null;
    out.emoji = v;
  }
  if ("image" in raw) {
    const v = str(raw.image, 300);
    if (v && !(v.startsWith("/") || v.startsWith("https://"))) return null;
    out.image = v || null;
  }
  if ("hidden" in raw) out.hidden = raw.hidden === true;
  if ("allergens" in raw) {
    if (raw.allergens === null) out.allergens = null;
    else if (Array.isArray(raw.allergens)) {
      out.allergens = [...new Set(raw.allergens.filter((a): a is string => typeof a === "string" && ALLERGEN_IDS.has(a)))];
    } else return null;
  }
  return out;
}

const SWATCH_RE = /^#[0-9a-fA-F]{6}$/;
export const MAX_SPLIT_PARTS = 20;

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

function sanitizeLine(item: MenuItem, wire: WireLine, flavorList: GelatoFlavor[]): { options: LineOptions } | null {
  const o = isObj(wire.options) ? wire.options : {};
  const options: LineOptions = {};

  if (item.customization === "coffee") {
    if (item.hasMilk && typeof o.milk === "string" && (MILK_OPTIONS as string[]).includes(o.milk)) {
      options.milk = o.milk as LineOptions["milk"];
    }
    if (typeof o.sugar === "string" && SUGAR_OPTIONS.includes(o.sugar)) options.sugar = o.sugar;
    if (typeof o.temperature === "string" && TEMPERATURE_OPTIONS.includes(o.temperature)) options.temperature = o.temperature;
  }

  if (item.customization === "gelato") {
    const byId = new Map(flavorList.map((f) => [f.id, f]));
    const flavors = Array.isArray(o.flavors) ? [...new Set(o.flavors.filter((f): f is string => typeof f === "string"))] : [];
    const max = item.gelato?.maxFlavors ?? 2;
    if (flavors.length < 1 || flavors.length > max || !flavors.every((f) => byId.has(f))) return null;
    options.flavors = flavors;
    options.flavorNames = flavors.map((f) => byId.get(f)!.name);
    if (o.panna === true) options.panna = true;
  }
  return { options };
}

// ── main entry point ─────────────────────────────────────────────────

export function evaluateCommand(state: ShopState, raw: unknown, ctx: CommandContext): CommandOutcome {
  if (!isObj(raw) || typeof raw.type !== "string") return fail(400, "invalid", "Comando non valido");
  const cmd = raw as unknown as Command;
  const menu = buildMenu(state);

  const STAFF_ONLY = new Set([
    "set", "toggle", "resetMorning", "setStock", "setStatus", "setPaid", "archiveDelivered", "unarchive",
    "resolveCall", "closeDay", "editMenu", "addItem", "removeItem", "resetDemo",
    "payLines", "setSplit", "paySplitShare", "addFlavor", "removeFlavor",
  ]);
  if (STAFF_ONLY.has(cmd.type) && !ctx.isStaff) return fail(401, "forbidden", "Accesso riservato al personale");

  const validTable = (t: unknown): t is string => {
    if (typeof t !== "string") return false;
    const n = Number(t);
    return Number.isInteger(n) && n >= 1 && n <= ctx.tables && String(n) === t;
  };

  switch (cmd.type) {
    case "set": {
      if (!isId(cmd.id) || !knownToggleIds(menu, listFlavors(state)).has(cmd.id) || typeof cmd.available !== "boolean") {
        return fail(400, "invalid", "Elemento sconosciuto");
      }
      return { ok: true, actions: [{ type: "set", id: cmd.id, available: cmd.available }] };
    }
    case "toggle": {
      if (!isId(cmd.id) || !knownToggleIds(menu, listFlavors(state)).has(cmd.id)) return fail(400, "invalid", "Elemento sconosciuto");
      return { ok: true, actions: [{ type: "toggle", id: cmd.id }] };
    }
    case "resetMorning":
      return { ok: true, actions: [{ type: "resetMorning" }] };
    case "setStock": {
      if (!isId(cmd.id) || !menu.some((i) => i.id === cmd.id)) return fail(400, "invalid", "Prodotto sconosciuto");
      if (cmd.qty !== null && !(Number.isInteger(cmd.qty) && cmd.qty >= 0 && cmd.qty <= MAX_STOCK)) {
        return fail(400, "invalid", "Quantità non valida");
      }
      return { ok: true, actions: [{ type: "setStock", id: cmd.id, qty: cmd.qty }] };
    }
    case "setStatus": {
      const order = state.orders.find((o) => o.id === cmd.id);
      if (!order || !STATUSES.has(cmd.status)) return fail(400, "invalid", "Comanda o stato non valido");
      if (order.status === "annullato") return fail(409, "state", "La comanda è annullata");
      return { ok: true, actions: [{ type: "setStatus", id: cmd.id, status: cmd.status }] };
    }
    case "setPaid": {
      if (!Array.isArray(cmd.ids) || cmd.ids.length > 200 || !cmd.ids.every(isId) || typeof cmd.paid !== "boolean") {
        return fail(400, "invalid", "Richiesta non valida");
      }
      return { ok: true, actions: [{ type: "setPaid", ids: cmd.ids, paid: cmd.paid }] };
    }
    case "payLines": {
      if (!validTable(cmd.tableId) || !Array.isArray(cmd.items) || cmd.items.length === 0 || cmd.items.length > 100) {
        return fail(400, "invalid", "Richiesta non valida");
      }
      const items: { orderId: string; lineId: string; qty: number }[] = [];
      const seen = new Set<string>();
      for (const it of cmd.items) {
        if (!isObj(it) || !isId(it.orderId) || !isId(it.lineId) || !Number.isInteger(it.qty) || (it.qty as number) < 1) {
          return fail(400, "invalid", "Richiesta non valida");
        }
        const key = `${it.orderId}/${it.lineId}`;
        const order = state.orders.find((o) => o.id === it.orderId);
        if (seen.has(key) || !order || order.tableId !== cmd.tableId) return fail(400, "invalid", "Articolo non valido");
        if ((it.qty as number) > unpaidQty(order, it.lineId as string)) return fail(409, "paid", "Questo articolo è già stato pagato");
        seen.add(key);
        items.push({ orderId: it.orderId as string, lineId: it.lineId as string, qty: it.qty as number });
      }
      if (state.splits?.[cmd.tableId]?.paid.length) {
        return fail(409, "state", "Il conto è già diviso alla romana: incassa le quote rimaste");
      }
      return { ok: true, actions: [{ type: "payLines", items, at: ctx.now }] };
    }
    case "setSplit": {
      if (!validTable(cmd.tableId)) return fail(400, "table", "Tavolo non valido");
      const split = state.splits?.[cmd.tableId];
      if (cmd.parts === null) {
        if (split?.paid.length) return fail(409, "state", "Sono già state incassate delle quote: non si può annullare");
        return { ok: true, actions: [{ type: "setSplit", tableId: cmd.tableId, parts: null, at: ctx.now }] };
      }
      if (!Number.isInteger(cmd.parts) || cmd.parts < 2 || cmd.parts > MAX_SPLIT_PARTS) return fail(400, "invalid", "Numero di persone non valido");
      if (split && cmd.parts <= split.paid.length) return fail(409, "state", "Ci sono già più quote incassate");
      if (tableDue(state, cmd.tableId) <= 0) return fail(409, "state", "Il tavolo non ha niente da pagare");
      return { ok: true, actions: [{ type: "setSplit", tableId: cmd.tableId, parts: cmd.parts, at: ctx.now }] };
    }
    case "paySplitShare": {
      if (!validTable(cmd.tableId) || !state.splits?.[cmd.tableId]) return fail(409, "state", "Il conto di questo tavolo non è diviso");
      if (unpaidOrdersOf(state.orders, cmd.tableId).length === 0) return fail(409, "state", "Il tavolo non ha niente da pagare");
      return { ok: true, actions: [{ type: "paySplitShare", tableId: cmd.tableId, amount: nextShare(state, cmd.tableId), at: ctx.now }] };
    }
    case "addFlavor": {
      const name = str(cmd.name, 40);
      if (!name) return fail(400, "invalid", "Scrivi il nome del gusto");
      const list = listFlavors(state);
      if (list.length >= MAX_FLAVORS) return fail(400, "invalid", `Massimo ${MAX_FLAVORS} gusti`);
      if (list.some((f) => f.name.toLowerCase() === name.toLowerCase())) return fail(409, "invalid", "Questo gusto c'è già");
      const base = `gusto-${slug(name) || "nuovo"}`;
      const id = list.some((f) => f.id === base) ? `${base}-${ctx.newId("").slice(-4)}` : base;
      const swatch = typeof cmd.swatch === "string" && SWATCH_RE.test(cmd.swatch) ? cmd.swatch : "#EFD49A";
      return { ok: true, actions: [{ type: "addFlavor", flavor: { id, name, note: str(cmd.note, 60) ?? "", swatch } }] };
    }
    case "removeFlavor": {
      if (!isId(cmd.id) || !listFlavors(state).some((f) => f.id === cmd.id)) return fail(400, "invalid", "Gusto sconosciuto");
      return { ok: true, actions: [{ type: "removeFlavor", id: cmd.id }] };
    }
    case "archiveDelivered":
      return { ok: true, actions: [{ type: "archiveDelivered" }] };
    case "unarchive": {
      const order = state.orders.find((o) => o.id === cmd.id);
      if (!order || order.status === "annullato") return fail(400, "invalid", "Comanda non ripristinabile");
      return { ok: true, actions: [{ type: "unarchive", id: cmd.id }] };
    }
    case "resolveCall":
      return { ok: true, actions: [{ type: "resolveCall", id: String(cmd.id) }] };
    case "closeDay": {
      const closure = { id: ctx.newId("day_"), at: ctx.now, ...buildReport(state) };
      return { ok: true, actions: [{ type: "closeDay", closure }] };
    }
    case "editMenu": {
      if (!isId(cmd.id) || !menu.some((i) => i.id === cmd.id)) return fail(400, "invalid", "Prodotto sconosciuto");
      const edit = sanitizeEdit(cmd.edit);
      if (!edit) return fail(400, "invalid", "Modifica non valida");
      return { ok: true, actions: [{ type: "editMenu", id: cmd.id, edit }] };
    }
    case "addItem": {
      const raw = isObj(cmd.item) ? cmd.item : {};
      const name = str(raw.name, 60);
      const price = Number(raw.price);
      const category = raw.category;
      if (!name || !Number.isFinite(price) || price < 0 || price > 500) return fail(400, "invalid", "Nome o prezzo non validi");
      if (typeof category !== "string" || !CATEGORY_IDS.has(category)) return fail(400, "invalid", "Categoria non valida");
      const item: MenuItem = {
        id: ctx.newId("c_"),
        name,
        description: str(raw.description, 200) ?? "",
        price: round2(price),
        category: category as CategoryId,
        staffGroup: STAFF_GROUP_FOR[category as CategoryId],
        emoji: str(raw.emoji, 8) || "🍰",
        customization: "none",
        custom: true,
      };
      return { ok: true, actions: [{ type: "addItem", item }] };
    }
    case "removeItem": {
      if (!state.customItems.some((i) => i.id === cmd.id)) return fail(400, "invalid", "Si possono eliminare solo i prodotti aggiunti da te");
      return { ok: true, actions: [{ type: "removeItem", id: cmd.id }] };
    }
    case "resetDemo":
      if (!ctx.demo) return fail(403, "forbidden", "Non disponibile in produzione");
      return { ok: true, actions: [{ type: "resetDemo" }] };

    // ── customer commands ───────────────────────────────────────────
    case "callStaff": {
      if (!validTable(cmd.tableId)) return fail(400, "table", "Tavolo non valido");
      if (!ctx.keyOk(cmd.tableId, cmd.key)) return fail(403, "forbidden", "Scansiona il QR del tavolo");
      if (cmd.kind !== "cameriere" && cmd.kind !== "conto") return fail(400, "invalid", "Richiesta non valida");
      const open = state.calls.some((c) => c.tableId === cmd.tableId && c.kind === cmd.kind && !c.done);
      if (open) return { ok: true, actions: [] };
      return {
        ok: true,
        actions: [{ type: "addCall", call: { id: ctx.newId("call_"), tableId: cmd.tableId, kind: cmd.kind, at: ctx.now } }],
      };
    }
    case "cancelOrder": {
      const order = state.orders.find((o) => o.id === cmd.id);
      if (!order) return fail(404, "invalid", "Comanda non trovata");
      if (order.status === "annullato") return { ok: true, actions: [] };
      if (order.paid) return fail(409, "paid", "La comanda è già pagata");
      if (ctx.isStaff) {
        return { ok: true, actions: [{ type: "cancelOrder", id: order.id, by: "banco", reason: str(cmd.reason, 120) || undefined }] };
      }
      if (!validTable(cmd.tableId) || order.tableId !== cmd.tableId || !ctx.keyOk(cmd.tableId, cmd.key)) {
        return fail(403, "forbidden", "Non puoi annullare questa comanda");
      }
      if (order.status !== "inviato") return fail(409, "state", "Il banco ha già preso in carico la comanda");
      return { ok: true, actions: [{ type: "cancelOrder", id: order.id, by: "cliente" }] };
    }
    case "placeOrder":
      return evaluatePlaceOrder(state, menu, cmd, ctx, validTable);
  }
  return fail(400, "invalid", "Comando sconosciuto");
}

function evaluatePlaceOrder(
  state: ShopState,
  menu: MenuItem[],
  cmd: Extract<Command, { type: "placeOrder" }>,
  ctx: CommandContext,
  validTable: (t: unknown) => t is string,
): CommandOutcome {
  if (!validTable(cmd.tableId)) return fail(400, "table", "Tavolo non valido");
  if (!ctx.keyOk(cmd.tableId, cmd.key)) return fail(403, "forbidden", "Scansiona il QR del tavolo per ordinare");
  if (!Array.isArray(cmd.lines) || cmd.lines.length === 0) return fail(400, "empty", "L'ordine è vuoto");
  if (cmd.lines.length > MAX_LINES) return fail(400, "invalid", "Troppi articoli");

  // Anti-spam: one order every few seconds, and a cap on orders still waiting for the counter.
  const mine = state.orders.filter((o) => o.tableId === cmd.tableId && o.status !== "annullato");
  const last = mine.reduce((m, o) => Math.max(m, o.createdAt), 0);
  if (ctx.now - last < ORDER_COOLDOWN_MS) {
    return fail(429, "rate", "Attendi qualche secondo prima di inviare un altro ordine", {
      retryAfterSec: Math.ceil((ORDER_COOLDOWN_MS - (ctx.now - last)) / 1000),
    });
  }
  if (mine.filter((o) => o.status === "inviato" && !o.archived).length >= MAX_PENDING_PER_TABLE) {
    return fail(429, "too_many", "Hai già diverse comande in attesa: aspetta che il banco le prenda in carico");
  }

  const availability = effectiveAvailability(state);
  const lines: CartLine[] = [];
  const blocked: string[] = [];
  const wanted = new Map<string, number>();

  for (const wire of cmd.lines) {
    const item = isObj(wire) ? menu.find((i) => i.id === wire.itemId) : undefined;
    const qty = isObj(wire) ? wire.qty : NaN;
    if (!item || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return fail(400, "invalid", "Articolo non valido");
    const clean = sanitizeLine(item, wire, listFlavors(state));
    if (!clean) return fail(400, "invalid", "Opzioni non valide");

    const lineId = str(wire.lineId, 40) || ctx.newId("l_");
    const flavorsOk = (clean.options.flavors ?? []).every((f) => isAvailableIn(availability, f));
    if (item.hidden || !isAvailableIn(availability, item.id) || !flavorsOk) blocked.push(lineId);

    wanted.set(item.id, (wanted.get(item.id) ?? 0) + qty);
    lines.push({
      lineId,
      itemId: item.id,
      name: item.name,
      emoji: item.emoji,
      unitPrice: unitPriceFor(item, clean.options),
      qty,
      options: clean.options,
    });
  }

  if (blocked.length) return fail(409, "unavailable", "Qualcosa è appena terminato", { lineIds: blocked });

  const short = lines.filter((l) => {
    const left = state.stock[l.itemId];
    return left !== undefined && (wanted.get(l.itemId) ?? 0) > left;
  });
  if (short.length) {
    return fail(409, "stock", "Quantità non più disponibile", { lineIds: short.map((l) => l.lineId) });
  }

  const orderId = ctx.newId("ord_");
  return {
    ok: true,
    orderId,
    actions: [
      {
        type: "placeOrder",
        order: {
          id: orderId,
          tableId: cmd.tableId,
          createdAt: ctx.now,
          updatedAt: ctx.now,
          lines,
          note: str(cmd.note, MAX_NOTE) ?? "",
          total: round2(lines.reduce((s, l) => s + l.unitPrice * l.qty, 0)),
          status: "inviato",
        },
      },
    ],
  };
}
