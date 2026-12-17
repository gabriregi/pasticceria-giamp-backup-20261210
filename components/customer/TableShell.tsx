"use client";

import { useEffect, useState } from "react";
import { ShopProvider } from "@/context/ShopContext";
import { CustomerApp } from "./CustomerApp";

/**
 * Connects a table page to the server. The secret code from the QR (`?k=…`) is remembered on the phone,
 * so a refresh or a "back" navigation does not lose the right to order.
 */
export function TableShell({ table, urlKey }: { table: string; urlKey?: string }) {
  const storageKey = `giamp:key:${table}`;
  const [tableKey, setTableKey] = useState<string | undefined>(urlKey);
  const [requireKey, setRequireKey] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let key = urlKey;
    try {
      if (key) window.localStorage.setItem(storageKey, key);
      else key = window.localStorage.getItem(storageKey) ?? undefined;
    } catch {
      /* private mode: the URL key still works for this visit */
    }
    setTableKey(key);

    fetch("/api/config", { cache: "no-store" })
      .then((r) => r.json())
      .then((c: { requireKey?: boolean }) => setRequireKey(!!c.requireKey))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [urlKey, storageKey]);

  if (!loaded) return <div className="paper min-h-dvh" aria-busy="true" />;

  return (
    <ShopProvider scope={{ kind: "table", table, tableKey }}>
      <CustomerApp tableId={table} orderingBlocked={requireKey && !tableKey} />
    </ShopProvider>
  );
}
