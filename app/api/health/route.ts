import { getStore } from "@/lib/server/store";
import { noStore } from "@/lib/server/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const startedAt = Date.now();

/** Liveness check for Docker and uptime monitors. Exposes nothing sensitive. */
export async function GET() {
  const { state } = getStore();
  return Response.json(
    { ok: true, rev: state.rev, uptimeSec: Math.round((Date.now() - startedAt) / 1000) },
    { headers: noStore },
  );
}
