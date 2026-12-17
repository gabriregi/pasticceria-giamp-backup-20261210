import "server-only";
import ExcelJS from "exceljs";
import type { DetailedReport } from "@/lib/report";

/** Builds the downloadable .xlsx: a summary sheet plus one sheet per breakdown. */

const SLATE = "FF637883";
const NIGHT = "FF1B2226";
const ZEBRA = "FFF4F6F7";
const EURO = '€ #,##0.00;[Red]-€ #,##0.00';
const PCT = "0.0%";

type Col = { header: string; key: string; width: number; fmt?: string; align?: "left" | "center" | "right" };

function table(ws: ExcelJS.Worksheet, startRow: number, cols: Col[], rows: Record<string, unknown>[], totals?: Record<string, unknown>) {
  const header = ws.getRow(startRow);
  cols.forEach((c, i) => {
    const cell = header.getCell(i + 1);
    cell.value = c.header;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: SLATE } };
    cell.alignment = { vertical: "middle", wrapText: true, horizontal: c.align ?? "left" };
    if (!ws.getColumn(i + 1).width || (ws.getColumn(i + 1).width ?? 0) < c.width) ws.getColumn(i + 1).width = c.width;
  });
  header.height = 22;
  rows.forEach((r, ri) => {
    const row = ws.getRow(startRow + 1 + ri);
    cols.forEach((c, ci) => {
      const cell = row.getCell(ci + 1);
      const v = r[c.key];
      cell.value = typeof v === "boolean" ? (v ? "Sì" : "No") : (v as ExcelJS.CellValue) ?? "";
      if (c.fmt) cell.numFmt = c.fmt;
      cell.alignment = { vertical: "top", wrapText: true, horizontal: c.align ?? (typeof v === "number" ? "right" : "left") };
      if (ri % 2 === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
    });
  });
  let end = startRow + rows.length;
  if (totals && rows.length) {
    end += 1;
    const row = ws.getRow(end);
    cols.forEach((c, ci) => {
      const cell = row.getCell(ci + 1);
      cell.value = (totals[c.key] as ExcelJS.CellValue) ?? "";
      if (c.fmt) cell.numFmt = c.fmt;
      cell.font = { bold: true };
      cell.border = { top: { style: "thin", color: { argb: NIGHT } } };
    });
  }
  if (rows.length) ws.autoFilter = { from: { row: startRow, column: 1 }, to: { row: startRow + rows.length, column: cols.length } };
  return end;
}

function sheet(wb: ExcelJS.Workbook, name: string, title: string, subtitle: string) {
  const ws = wb.addWorksheet(name, { views: [{ state: "frozen", ySplit: 4 }], pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  ws.getCell("A1").value = title;
  ws.getCell("A1").font = { bold: true, size: 15, color: { argb: NIGHT } };
  ws.getCell("A2").value = subtitle;
  ws.getCell("A2").font = { italic: true, color: { argb: "FF5F6B70" } };
  return ws;
}

const sum = <T>(rows: T[], key: keyof T) => Math.round(rows.reduce((s, r) => s + Number(r[key] ?? 0), 0) * 100) / 100;

export async function buildReportWorkbook(r: DetailedReport): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Pasticceria Giamp · ordini al tavolo";
  wb.created = new Date();
  const sub = `${r.period.label} · generato il ${r.generatedAt}`;

  // 1. Riepilogo
  const ws = wb.addWorksheet("Riepilogo", { pageSetup: { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  ws.getColumn(1).width = 38;
  ws.getColumn(2).width = 30;
  ws.getColumn(4).width = 26;
  ws.getColumn(5).width = 14;
  ws.getColumn(6).width = 14;
  ws.getCell("A1").value = r.title;
  ws.getCell("A1").font = { bold: true, size: 18, color: { argb: NIGHT } };
  ws.getCell("A2").value = r.period.label;
  ws.getCell("A2").font = { bold: true, size: 12, color: { argb: SLATE } };
  ws.getCell("A3").value = `Dal ${r.period.fromText} al ${r.period.toText} · generato il ${r.generatedAt} (ora ${r.tz})`;
  ws.getCell("A3").font = { italic: true, color: { argb: "FF5F6B70" } };

  const s = r.summary;
  const kv: [string, ExcelJS.CellValue, string?][] = [
    ["Incassato (comande pagate)", s.paid, EURO],
    ["Da incassare (non ancora pagato)", s.unpaid, EURO],
    ["Totale venduto (escluse annullate)", s.gross, EURO],
    ["Comande", s.orders],
    ["  di cui pagate", s.paidOrders],
    ["  di cui da pagare", s.unpaidOrders],
    ["Comande annullate", s.cancelled],
    ["Articoli venduti", s.itemsSold],
    ["Scontrino medio per comanda", s.avgTicket, EURO],
    ["Tavoli serviti", s.tables],
    ["Tempo medio di servizio (ordine → consegna)", s.avgServiceMin === null ? "n.d." : `${s.avgServiceMin} min`],
    ["Tempo medio di presa in carico", s.avgStartMin === null ? "n.d." : `${s.avgStartMin} min`],
    ["Prima comanda", s.firstOrder],
    ["Ultima comanda", s.lastOrder],
    ["Fascia oraria più intensa", s.busiestHour],
    ["Prodotto più venduto (per incasso)", s.topProduct],
    ["Chiamate cameriere", s.waiterCalls],
    ["Richieste del conto", s.billCalls],
  ];
  ws.getCell("A5").value = "Riepilogo";
  ws.getCell("A5").font = { bold: true, size: 13 };
  kv.forEach(([k, v, fmt], i) => {
    const row = 6 + i;
    const a = ws.getCell(`A${row}`);
    const b = ws.getCell(`B${row}`);
    a.value = k;
    b.value = v;
    if (fmt) b.numFmt = fmt;
    b.alignment = { horizontal: "right" };
    const highlight = i < 3;
    a.font = { bold: highlight };
    b.font = { bold: highlight, size: highlight ? 13 : 11, color: highlight ? { argb: SLATE } : undefined };
    if (i % 2 === 0) [a, b].forEach((c) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } }));
  });

  // Category box to the right of the summary (columns D–G)
  ws.getColumn(3).width = 3;
  ws.getColumn(7).width = 14;
  ws.getCell("D5").value = "Per categoria";
  ws.getCell("D5").font = { bold: true, size: 13 };
  ["Categoria", "Pezzi", "Incasso", "% sul totale"].forEach((h, i) => {
    const cell = ws.getRow(6).getCell(4 + i);
    cell.value = h;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: SLATE } };
  });
  r.byCategory.forEach((c, i) => {
    const row = ws.getRow(7 + i);
    row.getCell(4).value = c.category;
    row.getCell(5).value = c.qty;
    row.getCell(6).value = c.revenue;
    row.getCell(6).numFmt = EURO;
    row.getCell(7).value = c.share;
    row.getCell(7).numFmt = PCT;
  });
  if (!r.byCategory.length) ws.getCell("D7").value = "Nessuna vendita nel periodo";

  ws.getCell(`A${7 + kv.length}`).value =
    "Note: 'Incassato' conta solo le comande segnate come pagate al banco. I tempi di servizio sono disponibili per le comande gestite dopo l'attivazione del report.";
  ws.getCell(`A${7 + kv.length}`).font = { italic: true, size: 9, color: { argb: "FF5F6B70" } };

  // 2. Comande
  const wsO = sheet(wb, "Comande", "Comande", sub);
  table(
    wsO,
    4,
    [
      { header: "N.", key: "code", width: 7 },
      { header: "Data", key: "date", width: 12 },
      { header: "Ora", key: "time", width: 8 },
      { header: "Tavolo", key: "table", width: 8, align: "center" },
      { header: "Stato", key: "status", width: 15 },
      { header: "Pagato", key: "paid", width: 8, align: "center" },
      { header: "Ora pagamento", key: "paidAt", width: 12 },
      { header: "Articoli", key: "items", width: 9 },
      { header: "Totale", key: "total", width: 12, fmt: EURO },
      { header: "Servizio (min)", key: "serviceMin", width: 12 },
      { header: "Nota del cliente", key: "note", width: 36 },
    ],
    r.orders as unknown as Record<string, unknown>[],
    { code: "TOTALE", items: sum(r.orders, "items"), total: sum(r.orders, "total") },
  );

  // 3. Dettaglio articoli
  const wsL = sheet(wb, "Dettaglio articoli", "Ogni riga di ogni comanda", sub);
  table(
    wsL,
    4,
    [
      { header: "N. comanda", key: "code", width: 10 },
      { header: "Data", key: "date", width: 12 },
      { header: "Ora", key: "time", width: 8 },
      { header: "Tavolo", key: "table", width: 8, align: "center" },
      { header: "Prodotto", key: "product", width: 28 },
      { header: "Categoria", key: "category", width: 16 },
      { header: "Personalizzazioni", key: "details", width: 40 },
      { header: "Q.tà", key: "qty", width: 7 },
      { header: "Prezzo unit.", key: "unitPrice", width: 12, fmt: EURO },
      { header: "Totale riga", key: "lineTotal", width: 12, fmt: EURO },
      { header: "Stato comanda", key: "status", width: 15 },
      { header: "Pagato", key: "paid", width: 8, align: "center" },
    ],
    r.lines as unknown as Record<string, unknown>[],
  );

  // 4. Prodotti
  const wsP = sheet(wb, "Prodotti", "Vendite per prodotto (escluse annullate)", sub);
  table(
    wsP,
    4,
    [
      { header: "Prodotto", key: "product", width: 30 },
      { header: "Categoria", key: "category", width: 16 },
      { header: "Pezzi", key: "qty", width: 9 },
      { header: "Incasso", key: "revenue", width: 13, fmt: EURO },
      { header: "Prezzo medio", key: "avgPrice", width: 13, fmt: EURO },
      { header: "% sul totale", key: "share", width: 12, fmt: PCT },
    ],
    r.byProduct as unknown as Record<string, unknown>[],
    { product: "TOTALE", qty: sum(r.byProduct, "qty"), revenue: sum(r.byProduct, "revenue") },
  );

  // 5. Fasce orarie
  const wsH = sheet(wb, "Fasce orarie", "Comande per fascia oraria", sub);
  table(
    wsH,
    4,
    [
      { header: "Fascia", key: "hour", width: 14 },
      { header: "Comande", key: "orders", width: 10 },
      { header: "Articoli", key: "items", width: 10 },
      { header: "Incasso", key: "revenue", width: 13, fmt: EURO },
    ],
    r.byHour as unknown as Record<string, unknown>[],
    { hour: "TOTALE", orders: sum(r.byHour, "orders"), items: sum(r.byHour, "items"), revenue: sum(r.byHour, "revenue") },
  );

  // 6. Tavoli
  const wsT = sheet(wb, "Tavoli", "Vendite per tavolo", sub);
  table(
    wsT,
    4,
    [
      { header: "Tavolo", key: "table", width: 9, align: "center" },
      { header: "Comande", key: "orders", width: 10 },
      { header: "Articoli", key: "items", width: 10 },
      { header: "Totale", key: "gross", width: 13, fmt: EURO },
      { header: "Pagato", key: "paid", width: 13, fmt: EURO },
      { header: "Da pagare", key: "unpaid", width: 13, fmt: EURO },
      { header: "Prima comanda", key: "first", width: 13 },
      { header: "Ultima comanda", key: "last", width: 13 },
    ],
    r.byTable as unknown as Record<string, unknown>[],
    { table: "TOTALE", orders: sum(r.byTable, "orders"), items: sum(r.byTable, "items"), gross: sum(r.byTable, "gross"), paid: sum(r.byTable, "paid"), unpaid: sum(r.byTable, "unpaid") },
  );

  // 7. Giorni (only useful for multi-day periods)
  if (r.byDay.length > 1) {
    const wsD = sheet(wb, "Giorni", "Andamento giorno per giorno", sub);
    table(
      wsD,
      4,
      [
        { header: "Data", key: "date", width: 12 },
        { header: "Giorno", key: "weekday", width: 12 },
        { header: "Comande", key: "orders", width: 10 },
        { header: "Annullate", key: "cancelled", width: 10 },
        { header: "Totale venduto", key: "gross", width: 14, fmt: EURO },
        { header: "Incassato", key: "paid", width: 13, fmt: EURO },
        { header: "Scontrino medio", key: "avgTicket", width: 14, fmt: EURO },
      ],
      r.byDay as unknown as Record<string, unknown>[],
      { date: "TOTALE", orders: sum(r.byDay, "orders"), cancelled: sum(r.byDay, "cancelled"), gross: sum(r.byDay, "gross"), paid: sum(r.byDay, "paid") },
    );
  }

  // 8. Gelato & latte
  if (r.flavors.length || r.milk.length) {
    const wsG = sheet(wb, "Gusti e latte", "Gusti di gelato e tipi di latte richiesti", sub);
    let end = 4;
    if (r.flavors.length) {
      end = table(wsG, 4, [{ header: "Gusto", key: "flavor", width: 28 }, { header: "Palline", key: "scoops", width: 10 }], r.flavors as unknown as Record<string, unknown>[], { flavor: "TOTALE", scoops: sum(r.flavors, "scoops") });
      end += 2;
    }
    if (r.milk.length) {
      wsG.getCell(`A${end}`).value = "Tipi di latte";
      wsG.getCell(`A${end}`).font = { bold: true, size: 12 };
      const header = end + 1;
      [["Latte", 28], ["Bevande", 10]].forEach(([h], i) => {
        const c = wsG.getRow(header).getCell(i + 1);
        c.value = h as string;
        c.font = { bold: true, color: { argb: "FFFFFFFF" } };
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: SLATE } };
      });
      r.milk.forEach((m, i) => {
        wsG.getRow(header + 1 + i).getCell(1).value = m.milk;
        wsG.getRow(header + 1 + i).getCell(2).value = m.qty;
      });
    }
  }

  // 9. Annullate
  if (r.cancelled.length) {
    const wsC = sheet(wb, "Annullate", "Comande annullate", sub);
    table(
      wsC,
      4,
      [
        { header: "N.", key: "code", width: 7 },
        { header: "Data", key: "date", width: 12 },
        { header: "Ora", key: "time", width: 8 },
        { header: "Tavolo", key: "table", width: 8, align: "center" },
        { header: "Totale", key: "total", width: 12, fmt: EURO },
        { header: "Annullata da", key: "cancelledBy", width: 13 },
        { header: "Motivo", key: "cancelReason", width: 40 },
      ],
      r.cancelled as unknown as Record<string, unknown>[],
      { code: "TOTALE", total: sum(r.cancelled, "total") },
    );
  }

  // 10. Chiamate
  if (r.calls.length) {
    const wsK = sheet(wb, "Chiamate", "Chiamate cameriere e richieste del conto", sub);
    table(
      wsK,
      4,
      [
        { header: "Data", key: "date", width: 12 },
        { header: "Ora", key: "time", width: 8 },
        { header: "Tavolo", key: "table", width: 8, align: "center" },
        { header: "Tipo", key: "kind", width: 22 },
        { header: "Gestita", key: "handled", width: 9, align: "center" },
      ],
      r.calls as unknown as Record<string, unknown>[],
    );
  }

  return Buffer.from(await wb.xlsx.writeBuffer());
}
