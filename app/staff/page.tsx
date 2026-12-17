import type { Metadata } from "next";
import { StaffGate } from "@/components/staff/StaffGate";

export const metadata: Metadata = { title: "Banco" };

export default function StaffPage() {
  return <StaffGate />;
}
