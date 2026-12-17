import { getFlavor } from "@/data/menuData";
import { FLAVOR_EN, optionLabel, type Lang } from "@/data/menuEn";
import type { CartLine, OrderStatus } from "@/lib/types";

const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });

export const formatEuro = (value: number) => euro.format(value);

export function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
}

export function timeAgo(ts: number, now: number) {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 45) return "adesso";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min fa`;
  const h = Math.floor(m / 60);
  return `${h} h fa`;
}

/** Human-readable option details for a cart/order line, e.g. "Latte di avena · Senza zucchero". */
export function describeOptions(line: CartLine, lang: Lang = "it"): string[] {
  const o = line.options;
  const parts: string[] = [];
  if (o.flavors?.length) {
    parts.push(
      o.flavors
        .map((id, i) => (lang === "en" ? FLAVOR_EN[id]?.name : undefined) ?? o.flavorNames?.[i] ?? getFlavor(id)?.name ?? id)
        .join(", "),
    );
  }
  if (o.panna) parts.push(lang === "en" ? "with whipped cream" : "con panna");
  if (o.milk && o.milk !== "Normale") {
    if (lang === "en") parts.push(o.milk === "Senza Lattosio" ? "lactose-free milk" : `${optionLabel(o.milk, "en").toLowerCase()} milk`);
    else parts.push(o.milk === "Senza Lattosio" ? "latte senza lattosio" : `latte di ${o.milk.toLowerCase()}`);
  }
  if (o.sugar && o.sugar !== "Normale") parts.push(optionLabel(o.sugar, lang).toLowerCase());
  if (o.temperature && o.temperature !== "Normale") parts.push(optionLabel(o.temperature, lang).toLowerCase());
  return parts;
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  inviato: "Inviato",
  in_preparazione: "In preparazione",
  consegnato: "Consegnato",
  annullato: "Annullato",
};

export const STATUS_LABEL_EN: Record<OrderStatus, string> = {
  inviato: "Sent",
  in_preparazione: "Being prepared",
  consegnato: "Delivered",
  annullato: "Cancelled",
};

export const statusLabel = (status: OrderStatus, lang: Lang = "it") =>
  (lang === "en" ? STATUS_LABEL_EN : STATUS_LABEL)[status];

export const lineTotal = (l: CartLine) => l.unitPrice * l.qty;
export const linesTotal = (lines: CartLine[]) =>
  Math.round(lines.reduce((s, l) => s + lineTotal(l), 0) * 100) / 100;
export const linesCount = (lines: CartLine[]) => lines.reduce((s, l) => s + l.qty, 0);

export function makeId(prefix = "") {
  // crypto.randomUUID is unavailable on plain-http LAN origins, so keep it simple.
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
