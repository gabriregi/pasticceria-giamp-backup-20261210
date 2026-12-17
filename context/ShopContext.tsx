"use client";

/**
 * Live shop state, shared by every device through the server.
 *
 *  - The server (app/api/*) is the source of truth and persists to disk.
 *  - The browser listens on Server-Sent Events (/api/events): every change arrives within milliseconds.
 *  - Staff actions are applied optimistically (instant UI) and confirmed by the server. If the connection
 *    drops they are queued in localStorage and replayed automatically when the network is back.
 *  - Customer actions (sending/cancelling an order, calling the staff) always need the server.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Command, FailReason } from "@/lib/commands";
import {
  buildMenu,
  listFlavors,
  effectiveAvailability,
  INITIAL_STATE,
  isAvailableIn,
  normalizeState,
  reducer,
  type Action,
} from "@/lib/shop";
import type { CallKind, CartLine, GelatoFlavor, MenuEdit, MenuItem, Order, OrderStatus, ShopState } from "@/lib/types";

export type Scope =
  | { kind: "staff" }
  | { kind: "table"; table: string; tableKey?: string }
  | { kind: "public" };

export type PlaceOrderResult =
  | { ok: true; order: Order }
  | { ok: false; reason: FailReason | "offline"; message: string; lineIds?: string[]; retryAfterSec?: number };

type ApiOk = { ok: true; orderId?: string; state: unknown };
type ApiFail = { ok: false; reason: FailReason; error: string; lineIds?: string[]; retryAfterSec?: number };

const OUTBOX_KEY = "giamp:outbox:v1";

const NEXT_STATUS: Record<OrderStatus, OrderStatus | null> = {
  inviato: "in_preparazione",
  in_preparazione: "consegnato",
  consegnato: null,
  annullato: null,
};

interface ShopContextValue {
  state: ShopState;
  /** False until the first state has been loaded. */
  ready: boolean;
  /** Live connection to the server is up. */
  online: boolean;
  /** Staff actions waiting to be sent because the connection dropped. */
  pending: number;
  menu: MenuItem[];
  /** The shop's gelato flavours (editable by the staff). */
  flavors: GelatoFlavor[];
  availability: Record<string, boolean>;
  isAvailable: (id: string) => boolean;
  toggleAvailability: (id: string) => void;
  setAvailability: (id: string, available: boolean) => void;
  resetMorning: () => void;
  setStock: (id: string, qty: number | null) => void;
  placeOrder: (tableId: string, lines: CartLine[], note: string) => Promise<PlaceOrderResult>;
  cancelOrder: (id: string, reason?: string) => Promise<{ ok: boolean; message?: string }>;
  setOrderStatus: (id: string, status: OrderStatus) => void;
  advanceOrder: (id: string) => void;
  archiveDelivered: () => void;
  unarchiveOrder: (id: string) => void;
  setOrdersPaid: (ids: string[], paid: boolean) => void;
  /** Split bill "per prodotto": collect some pieces of a table's orders. */
  payLines: (tableId: string, items: { orderId: string; lineId: string; qty: number }[]) => Promise<Result>;
  /** Split bill "alla romana": divide the table's bill in `parts` shares (null cancels). */
  setSplit: (tableId: string, parts: number | null) => Promise<Result>;
  paySplitShare: (tableId: string) => Promise<Result>;
  addFlavor: (flavor: { name: string; note?: string; swatch?: string }) => Promise<Result>;
  removeFlavor: (id: string) => Promise<Result>;
  callStaff: (kind: CallKind) => Promise<{ ok: boolean; message?: string }>;
  resolveCall: (id: string) => void;
  closeDay: () => Promise<{ ok: boolean; message?: string }>;
  editMenuItem: (id: string, edit: MenuEdit) => Promise<{ ok: boolean; message?: string }>;
  addMenuItem: (item: Partial<MenuItem>) => Promise<{ ok: boolean; message?: string }>;
  removeMenuItem: (id: string) => void;
  resetDemo: () => void;
}

type Result = { ok: boolean; message?: string };

const ShopContext = createContext<ShopContextValue | null>(null);

const readOutbox = (): Command[] => {
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(OUTBOX_KEY) ?? "[]");
    return Array.isArray(raw) ? (raw as Command[]) : [];
  } catch {
    return [];
  }
};
const writeOutbox = (list: Command[]) => {
  try {
    window.localStorage.setItem(OUTBOX_KEY, JSON.stringify(list.slice(-200)));
  } catch {
    /* storage full / private mode */
  }
};

async function post(cmd: Command): Promise<ApiOk | ApiFail | null> {
  try {
    const res = await fetch("/api/command", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(cmd),
    });
    return (await res.json()) as ApiOk | ApiFail;
  } catch {
    return null; // network failure
  }
}

export function ShopProvider({ scope, children }: { scope: Scope; children: ReactNode }) {
  const [state, setState] = useState<ShopState>(INITIAL_STATE);
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(false);
  const [pending, setPending] = useState(0);
  const stateRef = useRef(state);
  stateRef.current = state;

  const table = scope.kind === "table" ? scope.table : undefined;
  const tableKey = scope.kind === "table" ? scope.tableKey : undefined;
  const scopeId = scope.kind === "table" ? `table:${table}` : scope.kind;
  const query = useMemo(
    () => (table ? `?table=${encodeURIComponent(table)}${tableKey ? `&k=${encodeURIComponent(tableKey)}` : ""}` : ""),
    [table, tableKey],
  );

  // Accept a snapshot if it is newer, or if the server was reset (different epoch).
  const applyRemote = useCallback((incoming: unknown) => {
    const next = normalizeState(incoming);
    if (!next) return;
    setState((prev) => (next.epoch !== prev.epoch || next.rev >= prev.rev ? next : prev));
    setReady(true);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/state${query}`, { cache: "no-store" });
      if (res.ok) applyRemote(await res.json());
    } catch {
      /* offline: keep what we have */
    }
  }, [applyRemote, query]);

  const flush = useCallback(async () => {
    let list = readOutbox();
    if (list.length === 0) return;
    while (list.length > 0) {
      const res = await post(list[0]);
      if (res === null) break; // still offline: keep the rest for later
      list = list.slice(1); // delivered, or rejected by the server: either way it must not block the queue
      writeOutbox(list);
      setPending(list.length);
    }
    void refresh();
  }, [refresh]);

  // Instant paint from the last known state (also lets the counter open while offline).
  useEffect(() => {
    try {
      const cached = normalizeState(JSON.parse(window.localStorage.getItem(`giamp:cache:v2:${scopeId}`) ?? "null"));
      if (cached) {
        setState(cached);
        setReady(true);
      }
    } catch {
      /* ignore */
    }
    setPending(readOutbox().length);
    void refresh();
  }, [scopeId, refresh]);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(`giamp:cache:v2:${scopeId}`, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }, [state, ready, scopeId]);

  // Live connection.
  useEffect(() => {
    let es: EventSource | null = null;
    let retry: number | undefined;
    let stopped = false;

    const connect = () => {
      es = new EventSource(`/api/events${query}`);
      es.onopen = () => {
        setOnline(true);
        void flush();
      };
      es.onmessage = (e) => {
        try {
          applyRemote(JSON.parse(e.data));
        } catch {
          /* ignore a malformed frame */
        }
      };
      es.onerror = () => {
        setOnline(false);
        if (es?.readyState === EventSource.CLOSED && !stopped) {
          es.close();
          retry = window.setTimeout(connect, 3000);
        }
      };
    };
    connect();

    const wake = () => {
      if (document.visibilityState === "visible") {
        void refresh();
        void flush();
      }
    };
    const back = () => {
      void refresh();
      void flush();
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", back);

    return () => {
      stopped = true;
      es?.close();
      window.clearTimeout(retry);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", back);
    };
  }, [query, applyRemote, refresh, flush]);

  /** Sends a command. With `optimistic`, the UI updates first and the command is queued if we are offline. */
  const run = useCallback(
    async (cmd: Command, optimistic?: Action) => {
      if (optimistic) setState((prev) => ({ ...reducer(prev, optimistic), rev: prev.rev }));
      const res = await post(cmd);
      if (res === null) {
        if (optimistic) {
          const list = [...readOutbox(), cmd];
          writeOutbox(list);
          setPending(list.length);
        }
        return null;
      }
      if (res.ok) applyRemote(res.state);
      else if (optimistic) void refresh(); // rolled back by the server's truth
      return res;
    },
    [applyRemote, refresh],
  );

  const availability = useMemo(() => effectiveAvailability(state), [state]);
  const menu = useMemo(() => buildMenu(state), [state]);
  const flavors = useMemo(() => listFlavors(state), [state]);
  const isAvailable = useCallback((id: string) => isAvailableIn(availability, id), [availability]);

  const asResult = (res: ApiOk | ApiFail | null) =>
    res === null
      ? { ok: false, message: "Nessuna connessione: riprova tra un momento." }
      : res.ok
        ? { ok: true }
        : { ok: false, message: res.error };

  const value = useMemo<ShopContextValue>(() => {
    const setAvailability = (id: string, available: boolean) =>
      void run({ type: "set", id, available }, { type: "set", id, available });

    return {
      state,
      ready,
      online,
      pending,
      menu,
      flavors,
      availability,
      isAvailable,
      setAvailability,
      // Sent as an absolute "set" so replaying it later can never flip the wrong way.
      toggleAvailability: (id) => setAvailability(id, stateRef.current.availability[id] === false),
      resetMorning: () => void run({ type: "resetMorning" }, { type: "resetMorning" }),
      setStock: (id, qty) => void run({ type: "setStock", id, qty }, { type: "setStock", id, qty }),

      placeOrder: async (tableId, lines, note) => {
        const res = await run({
          type: "placeOrder",
          tableId,
          key: tableKey,
          note,
          lines: lines.map((l) => ({ lineId: l.lineId, itemId: l.itemId, qty: l.qty, options: l.options })),
        });
        if (res === null) return { ok: false, reason: "offline", message: "Nessuna connessione: riprova tra un momento." };
        if (!res.ok) {
          return { ok: false, reason: res.reason, message: res.error, lineIds: res.lineIds, retryAfterSec: res.retryAfterSec };
        }
        const order = normalizeState(res.state)?.orders.find((o) => o.id === res.orderId);
        return order ? { ok: true, order } : { ok: false, reason: "invalid", message: "Errore imprevisto, riprova." };
      },

      cancelOrder: async (id, reason) => {
        const isStaff = scope.kind === "staff";
        const res = await run(
          { type: "cancelOrder", id, reason, tableId: table, key: tableKey },
          isStaff ? { type: "cancelOrder", id, by: "banco", reason } : undefined,
        );
        return asResult(res);
      },
      setOrderStatus: (id, status) =>
        void run({ type: "setStatus", id, status }, { type: "setStatus", id, status }),
      advanceOrder: (id) => {
        const order = stateRef.current.orders.find((o) => o.id === id);
        const next = order ? NEXT_STATUS[order.status] : null;
        if (next) void run({ type: "setStatus", id, status: next }, { type: "setStatus", id, status: next });
      },
      archiveDelivered: () => void run({ type: "archiveDelivered" }, { type: "archiveDelivered" }),
      unarchiveOrder: (id) => void run({ type: "unarchive", id }, { type: "unarchive", id }),
      setOrdersPaid: (ids, paid) => void run({ type: "setPaid", ids, paid }, { type: "setPaid", ids, paid }),
      payLines: async (tableId, items) => asResult(await run({ type: "payLines", tableId, items })),
      setSplit: async (tableId, parts) => asResult(await run({ type: "setSplit", tableId, parts })),
      paySplitShare: async (tableId) => asResult(await run({ type: "paySplitShare", tableId })),
      addFlavor: async (flavor) => asResult(await run({ type: "addFlavor", ...flavor })),
      removeFlavor: async (id) => asResult(await run({ type: "removeFlavor", id })),

      callStaff: async (kind) => {
        if (!table) return { ok: false, message: "Tavolo non valido" };
        return asResult(await run({ type: "callStaff", tableId: table, key: tableKey, kind }));
      },
      resolveCall: (id) => void run({ type: "resolveCall", id }, { type: "resolveCall", id }),
      closeDay: async () => asResult(await run({ type: "closeDay" })),
      editMenuItem: async (id, edit) => asResult(await run({ type: "editMenu", id, edit })),
      addMenuItem: async (item) => asResult(await run({ type: "addItem", item })),
      removeMenuItem: (id) => void run({ type: "removeItem", id }),
      resetDemo: () => void run({ type: "resetDemo" }),
    };
  }, [state, ready, online, pending, menu, flavors, availability, isAvailable, run, scope.kind, table, tableKey]);

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error("useShop deve essere usato dentro <ShopProvider>");
  return ctx;
}
