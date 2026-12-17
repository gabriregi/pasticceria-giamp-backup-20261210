import "server-only";
import fs from "node:fs";
import path from "node:path";
import { zonedDateKey } from "@/lib/report";
import type { DayClosure, Order, StaffCall } from "@/lib/types";
import { config } from "./config";

/**
 * At every "chiusura giornata" a full copy of that day's orders is saved in DATA_DIR/reports/.
 * The live state only keeps archived orders for 7 days: these files let you download detailed
 * reports for any past day or range, for as long as the files are kept.
 */

interface Snapshot {
  version: 1;
  closure: DayClosure;
  orders: Order[];
  calls: StaffCall[];
}

const dir = () => path.resolve(process.cwd(), config.dataDir, "reports");
const fileFor = (closure: DayClosure) => `chiusura-${zonedDateKey(closure.at, config.shopTz)}-${closure.id}.json`;
const isSnapshotFile = (f: string) => /^chiusura-\d{4}-\d{2}-\d{2}-[\w-]+\.json$/.test(f);

export async function saveClosureSnapshot(closure: DayClosure, allOrders: Order[], allCalls: StaffCall[]) {
  const orders = allOrders.filter((o) => o.createdAt > closure.from && o.createdAt <= closure.at);
  const calls = allCalls.filter((c) => c.at > closure.from && c.at <= closure.at);
  const snap: Snapshot = { version: 1, closure, orders, calls };
  await fs.promises.mkdir(dir(), { recursive: true });
  const target = path.join(dir(), fileFor(closure));
  await fs.promises.writeFile(`${target}.tmp`, JSON.stringify(snap));
  await fs.promises.rename(`${target}.tmp`, target);
}

async function readAll(): Promise<Snapshot[]> {
  let files: string[];
  try {
    files = (await fs.promises.readdir(dir())).filter(isSnapshotFile);
  } catch {
    return [];
  }
  const out: Snapshot[] = [];
  for (const f of files) {
    try {
      const s = JSON.parse(await fs.promises.readFile(path.join(dir(), f), "utf8")) as Snapshot;
      if (s?.version === 1 && Array.isArray(s.orders)) out.push(s);
    } catch {
      console.error(`[reports] unreadable snapshot ${f}`);
    }
  }
  return out;
}

/** Orders/calls for [from, to): the live state first (it has the latest status), then archived days. */
export async function collectHistory(live: { orders: Order[]; calls: StaffCall[] }, from: number, to: number) {
  const orders = new Map<string, Order>();
  const calls = new Map<string, StaffCall>();
  for (const o of live.orders) if (o.createdAt >= from && o.createdAt < to) orders.set(o.id, o);
  for (const c of live.calls) if (c.at >= from && c.at < to) calls.set(c.id, c);
  for (const s of await readAll()) {
    if (s.closure.at < from || s.closure.from >= to) continue;
    for (const o of s.orders) if (o.createdAt >= from && o.createdAt < to && !orders.has(o.id)) orders.set(o.id, o);
    for (const c of s.calls ?? []) if (c.at >= from && c.at < to && !calls.has(c.id)) calls.set(c.id, c);
  }
  return { orders: [...orders.values()], calls: [...calls.values()] };
}
