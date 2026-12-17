import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DemoLauncher } from "@/components/landing/DemoLauncher";
import { ShopProvider } from "@/context/ShopContext";
import { config } from "@/lib/server/config";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Demo ordini al tavolo",
  robots: { index: false, follow: false },
};

export default function DemoPage() {
  // In production the demo (which mentions the dev PIN) is off unless NEXT_PUBLIC_SHOW_DEMO=true.
  if (!config.showDemo) notFound();
  return (
    <ShopProvider scope={{ kind: "public" }}>
      <DemoLauncher />
    </ShopProvider>
  );
}
