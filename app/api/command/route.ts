import crypto from "node:crypto";
import { evaluateCommand } from "@/lib/commands";
import { viewFor } from "@/lib/shop";
import { isStaffRequest, tableKeyOk } from "@/lib/server/auth";
import { config } from "@/lib/server/config";
import { saveClosureSnapshot } from "@/lib/server/reportArchive";
import { getStore } from "@/lib/server/store";
import { noStore } from "@/lib/server/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY = 32_000;
const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${crypto.randomBytes(4).toString("hex")}`;

export async function POST(req: Request) {
  // Requiring JSON blocks cross-site form posts (they cannot send this content type without a CORS preflight).
  if (!req.headers.get("content-type")?.includes("application/json")) {
    return Response.json({ ok: false, reason: "invalid", error: "Content-Type non valido" }, { status: 415 });
  }
  const text = await req.text();
  if (text.length > MAX_BODY) {
    return Response.json({ ok: false, reason: "invalid", error: "Richiesta troppo grande" }, { status: 413 });
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ ok: false, reason: "invalid", error: "JSON non valido" }, { status: 400 });
  }

  const store = getStore();
  const isStaff = isStaffRequest(req, store.secret);
  const outcome = evaluateCommand(store.state, body, {
    isStaff,
    keyOk: (tableId, key) => tableKeyOk(store.secret, tableId, key),
    demo: config.demo,
    tables: config.tables,
    now: Date.now(),
    newId,
  });

  if (!outcome.ok) {
    const { status, ...rest } = outcome;
    return Response.json(rest, { status, headers: noStore });
  }

  const state = store.apply(outcome.actions);
  // Keep a full copy of the closed day so its detailed report stays downloadable after the 7-day retention.
  for (const a of outcome.actions) {
    if (a.type === "closeDay") {
      await saveClosureSnapshot(a.closure, state.orders, state.calls).catch((err) =>
        console.error("[reports] snapshot failed", err),
      );
    }
  }
  const b = body as { tableId?: unknown; key?: unknown };
  const table =
    typeof b.tableId === "string" && tableKeyOk(store.secret, b.tableId, typeof b.key === "string" ? b.key : undefined)
      ? b.tableId
      : undefined;

  return Response.json(
    { ok: true, orderId: outcome.orderId, state: viewFor(state, { staff: isStaff, table }) },
    { headers: noStore },
  );
}
