import { viewFor } from "@/lib/shop";
import { getStore } from "@/lib/server/store";
import { noStore, viewerFor } from "@/lib/server/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const viewer = viewerFor(req, url.searchParams.get("table"), url.searchParams.get("k"));
  return Response.json(viewFor(getStore().state, viewer), { headers: noStore });
}
