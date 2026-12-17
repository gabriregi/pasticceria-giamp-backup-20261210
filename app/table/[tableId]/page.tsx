import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TableShell } from "@/components/customer/TableShell";
import { config } from "@/lib/server/config";

type Params = Promise<{ tableId: string }>;
type Search = Promise<{ k?: string | string[] }>;

function parseTable(raw: string) {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= config.tables ? String(n) : null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { tableId } = await params;
  const table = parseTable(tableId);
  return { title: table ? `Tavolo ${table}` : "Tavolo" };
}

export default async function TablePage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { tableId } = await params;
  const table = parseTable(tableId);
  if (!table) notFound();
  const { k } = await searchParams;
  return <TableShell table={table} urlKey={typeof k === "string" && k ? k : undefined} />;
}
