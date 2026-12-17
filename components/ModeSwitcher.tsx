"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe, LayoutGrid, Smartphone, Store } from "lucide-react";
import { useInIframe } from "@/components/ui/hooks";

const MODES = [
  { href: "/", label: "Sito", icon: Globe, match: (p: string) => p === "/" },
  { href: "/demo", label: "Demo", icon: LayoutGrid, match: (p: string) => p.startsWith("/demo") },
  { href: "/table/4", label: "Cliente", icon: Smartphone, match: (p: string) => p.startsWith("/table") },
  { href: "/staff", label: "Banco", icon: Store, match: (p: string) => p.startsWith("/staff") },
];

/** Inlined at build time: shown in development, hidden in production unless NEXT_PUBLIC_SHOW_DEMO=true. */
const SHOW_DEMO = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_SHOW_DEMO === "true";

/** Demo-only mode switcher. Hidden inside the side-by-side iframes and in production. */
export function ModeSwitcher({ className = "" }: { className?: string }) {
  const pathname = usePathname() ?? "/";
  const inIframe = useInIframe();
  if (!SHOW_DEMO || inIframe) return null;

  return (
    <nav
      aria-label="Cambia vista demo"
      className={`inline-flex items-center gap-1 rounded-full bg-espresso/90 p-1 text-cream shadow-lg shadow-espresso/20 backdrop-blur print:hidden ${className}`}
    >
      {MODES.map(({ href, label, icon: Icon, match }) => {
        const active = match(pathname);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              active ? "bg-cream text-espresso" : "text-cream/75 hover:bg-white/10 hover:text-cream"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
