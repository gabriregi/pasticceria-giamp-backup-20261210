import { config } from "@/lib/server/config";
import { noStore } from "@/lib/server/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public, non-secret settings the pages need. */
export async function GET() {
  return Response.json(
    { demo: config.demo, tables: config.tables, requireKey: config.requireTableKey },
    { headers: noStore },
  );
}
