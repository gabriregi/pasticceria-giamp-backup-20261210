import { describeOptions, formatEuro, formatTime } from "@/lib/format";
import type { Order } from "@/lib/types";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

/** Prints a kitchen/counter ticket (58 mm thermal-printer friendly) through a hidden iframe. */
export function printOrder(order: Order) {
  const rows = order.lines
    .map((l) => {
      const details = describeOptions(l);
      return `<tr><td class="q">${l.qty}×</td><td>${esc(l.name)}${
        details.length ? `<div class="d">${esc(details.join(" · "))}</div>` : ""
      }</td><td class="r">${formatEuro(l.unitPrice * l.qty)}</td></tr>`;
    })
    .join("");

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Comanda ${esc(order.code)}</title><style>
    @page { size: 58mm auto; margin: 3mm; }
    body { font: 12px/1.35 ui-monospace, Consolas, monospace; width: 52mm; margin: 0; color: #000; }
    h1 { font-size: 15px; margin: 0 0 2px; text-align: center; }
    .t { font-size: 22px; font-weight: 700; text-align: center; margin: 4px 0; }
    .m { text-align: center; font-size: 11px; }
    hr { border: 0; border-top: 1px dashed #000; margin: 6px 0; }
    table { width: 100%; border-collapse: collapse; }
    td { vertical-align: top; padding: 1px 0; }
    .q { width: 7mm; font-weight: 700; } .r { text-align: right; white-space: nowrap; }
    .d { font-size: 11px; }
    .note { border: 1px solid #000; padding: 3px; margin-top: 4px; font-style: italic; }
    .tot { display: flex; justify-content: space-between; font-weight: 700; font-size: 14px; }
  </style></head><body>
    <h1>Pasticceria Giamp</h1>
    <div class="t">TAVOLO ${esc(order.tableId)}</div>
    <div class="m">Comanda n. ${esc(order.code)} · ${formatTime(order.createdAt)}</div>
    <hr><table>${rows}</table><hr>
    ${order.note ? `<div class="note">${esc(order.note)}</div>` : ""}
    <div class="tot"><span>TOTALE</span><span>${formatEuro(order.total)}</span></div>
    <div class="m">${order.paid ? "PAGATO" : "DA PAGARE IN CASSA"}</div>
  </body></html>`;

  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  window.setTimeout(() => {
    win.focus();
    win.print();
    window.setTimeout(() => frame.remove(), 2000);
  }, 150);
}
