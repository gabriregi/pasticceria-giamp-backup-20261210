import type { Viewport } from "next";
import { ShopHome } from "@/components/site/ShopHome";

export const viewport: Viewport = { themeColor: "#1b2226" };

export default function HomePage() {
  return <ShopHome />;
}
