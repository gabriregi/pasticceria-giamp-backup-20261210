import Image from "next/image";

interface BrandProps {
  size?: "sm" | "md" | "lg";
  tone?: "dark" | "light";
  subtitle?: string | null;
}

/** Wordmark: the round Giamp logo + serif name. */
export function Brand({ size = "md", tone = "dark", subtitle = "Pasticceria · Caffè · Gelateria — Bra" }: BrandProps) {
  const px = { sm: 44, md: 52, lg: 72 }[size];
  const name = { sm: "text-lg", md: "text-xl", lg: "text-3xl sm:text-4xl" }[size];
  const light = tone === "light";
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Image
        src="/logo-giamp.png"
        alt=""
        aria-hidden
        width={px}
        height={px}
        priority
        className={`shrink-0 rounded-full shadow-sm ${light ? "ring-2 ring-cream/20" : "ring-1 ring-giamp/30"}`}
      />
      <div className="min-w-0 leading-tight">
        <p className={`font-serif font-semibold tracking-tight ${name} ${light ? "text-cream" : "text-espresso"}`}>
          Pasticceria <span className={`italic ${light ? "text-giamp-200" : "text-giamp-700"}`}>Giamp</span>
        </p>
        {subtitle && (
          <p
            className={`truncate text-[11px] font-medium uppercase tracking-[0.14em] ${
              light ? "text-cream/60" : "text-espresso-500"
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
