import { isStaffRequest, tableKey } from "@/lib/server/auth";
import { config } from "@/lib/server/config";
import { getStore } from "@/lib/server/store";
import { noStore } from "@/lib/server/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Staff only: the secret code of each table, to print the QR codes. */
export async function GET(req: Request) {
  const { secret } = getStore();
  if (!isStaffRequest(req, secret)) {
    return Response.json({ error: "Accesso riservato al personale" }, { status: 401, headers: noStore });
  }
  const tables = Array.from({ length: config.tables }, (_, i) => {
    const id = String(i + 1);
    return { id, key: tableKey(secret, id) };
  });
  return Response.json({ tables, requireKey: config.requireTableKey }, { headers: noStore });
}
