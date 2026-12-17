import type { Metadata } from "next";
import { QrSheet } from "@/components/staff/QrSheet";

export const metadata: Metadata = { title: "QR dei tavoli" };

export default function QrPage() {
  return <QrSheet />;
}
