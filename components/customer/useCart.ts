"use client";

import { useCallback, useEffect, useState } from "react";
import { makeId } from "@/lib/format";
import type { CartLine } from "@/lib/types";

const keyFor = (tableId: string) => `giamp:cart:${tableId}`;
const signature = (l: Pick<CartLine, "itemId" | "options">) => `${l.itemId}|${JSON.stringify(l.options)}`;

/** Per-table cart, persisted locally (not shared with the counter until the order is sent). */
export function useCart(tableId: string) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(keyFor(tableId));
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) setLines(parsed as CartLine[]);
    } catch {
      /* ignore corrupt cart */
    }
    setLoaded(true);
  }, [tableId]);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(keyFor(tableId), JSON.stringify(lines));
    } catch {
      /* ignore */
    }
  }, [lines, loaded, tableId]);

  const add = useCallback((line: Omit<CartLine, "lineId">) => {
    setLines((prev) => {
      const sig = signature(line);
      const existing = prev.find((l) => signature(l) === sig);
      if (existing) {
        return prev.map((l) => (l.lineId === existing.lineId ? { ...l, qty: l.qty + line.qty } : l));
      }
      return [...prev, { ...line, lineId: makeId("l_") }];
    });
  }, []);

  const setQty = useCallback((lineId: string, qty: number) => {
    setLines((prev) =>
      qty <= 0 ? prev.filter((l) => l.lineId !== lineId) : prev.map((l) => (l.lineId === lineId ? { ...l, qty } : l)),
    );
  }, []);

  const remove = useCallback((lineId: string) => setLines((prev) => prev.filter((l) => l.lineId !== lineId)), []);
  const removeMany = useCallback(
    (ids: Set<string>) => setLines((prev) => prev.filter((l) => !ids.has(l.lineId))),
    [],
  );
  const clear = useCallback(() => setLines([]), []);

  return { lines, loaded, add, setQty, remove, removeMany, clear };
}
