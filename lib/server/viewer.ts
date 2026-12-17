import "server-only";
import type { Viewer } from "@/lib/shop";
import { isStaffRequest, tableKeyOk } from "./auth";
import { getStore } from "./store";

const validTable = (t: string | null | undefined): t is string => !!t && /^[1-9][0-9]?$/.test(t);

/** Who is asking? Staff (valid cookie) see everything; a customer sees their own table (valid key). */
export function viewerFor(req: Request, table?: string | null, key?: string | null): Viewer {
  const { secret } = getStore();
  const staff = isStaffRequest(req, secret);
  return {
    staff,
    table: validTable(table) && tableKeyOk(secret, table, key ?? undefined) ? table : undefined,
  };
}

export const noStore = { "Cache-Control": "no-store" } as const;
