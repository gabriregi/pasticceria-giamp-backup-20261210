import { buildDetailedReport, fmtDateTime, resolvePeriod, zonedDateKey, type Period, type PeriodKind } from "@/lib/report";
import { buildMenu } from "@/lib/shop";
import { isStaffRequest } from "@/lib/server/auth";
import { config } from "@/lib/server/config";
import { buildReportWorkbook } from "@/lib/server/reportExcel";
import { collectHistory } from "@/lib/server/reportArchive";
import { getStore } from "@/lib/server/store";
import { noStore } from "@/lib/server/viewer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KINDS = new Set<PeriodKind>(["current", "today", "yesterday", "week", "month", "custom"]);

/**
 * Staff only. Downloadable sales report.
 *   ?period=current|today|yesterday|week|month          preset periods
 *   ?period=custom&from=YYYY-MM-DD&to=YYYY-MM-DD        any range (max 1 year)
 *   ?period=closure&id=<closure id>  |  ?period=lastClosure   a past "chiusura giornata"
 *   &format=json                                          raw data instead of .xlsx
 */
export async function GET(req: Request) {
  const store = getStore();
  if (!isStaffRequest(req, store.secret)) {
    return Response.json({ error: "Accesso riservato al personale" }, { status: 401, headers: noStore });
  }
  const url = new URL(req.url);
  const kind = url.searchParams.get("period") ?? "current";
  const tz = config.shopTz;
  const now = Date.now();
  const { state } = store;

  let period: Period | null = null;
  if (kind === "closure" || kind === "lastClosure") {
    const id = url.searchParams.get("id");
    const closure = kind === "lastClosure" ? state.closures[state.closures.length - 1] : state.closures.find((c) => c.id === id);
    if (closure) period = { from: closure.from + 1, to: closure.at + 1, label: `Chiusura giornata del ${fmtDateTime(closure.at, tz)}` };
  } else if (KINDS.has(kind as PeriodKind)) {
    period = resolvePeriod(kind as PeriodKind, {
      now,
      tz,
      lastClosureAt: state.closures[state.closures.length - 1]?.at,
      fromDay: url.searchParams.get("from") ?? undefined,
      toDay: url.searchParams.get("to") ?? undefined,
    });
  }
  if (!period) {
    return Response.json({ error: "Periodo non valido" }, { status: 400, headers: noStore });
  }

  const history = await collectHistory({ orders: state.orders, calls: state.calls }, period.from, period.to);
  const report = buildDetailedReport({ ...history, period, menu: buildMenu(state), now, tz });

  if (url.searchParams.get("format") === "json") {
    return Response.json(report, { headers: noStore });
  }

  const firstTs = Math.min(...history.orders.map((o) => o.createdAt), Math.min(period.to - 1, now));
  const fromKey = zonedDateKey(Math.max(period.from, firstTs), tz);
  const toKey = zonedDateKey(Math.min(period.to - 1, now), tz);
  const filename = `report-giamp-${fromKey === toKey ? fromKey : `${fromKey}_${toKey}`}.xlsx`;
  const body = await buildReportWorkbook(report);
  return new Response(new Uint8Array(body), {
    headers: {
      ...noStore,
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
