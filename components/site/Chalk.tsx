/** Hand-drawn chalk bits, echoing the lettered labels on Giamp's Instagram photos. */

type Direction = "down-left" | "down-right" | "left" | "right";

const PATHS: Record<Direction, { line: string; head: string }> = {
  "down-left": { line: "M58 4 C 52 22, 40 36, 14 46", head: "M24 38 L13 46 L26 50" },
  "down-right": { line: "M6 4 C 12 22, 24 36, 50 46", head: "M40 38 L51 46 L38 50" },
  left: { line: "M60 20 C 44 12, 26 14, 8 26", head: "M10 14 L7 27 L20 30" },
  right: { line: "M4 20 C 20 12, 38 14, 56 26", head: "M54 14 L57 27 L44 30" },
};

export function ChalkArrow({ direction = "down-left", className = "" }: { direction?: Direction; className?: string }) {
  const p = PATHS[direction];
  return (
    <svg viewBox="0 0 64 54" fill="none" aria-hidden className={`h-10 w-12 ${className}`}>
      <path d={p.line} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d={p.head} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A little hand-drawn underline swoosh. */
export function ChalkUnderline({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 12" preserveAspectRatio="none" fill="none" aria-hidden className={`h-3 w-full ${className}`}>
      <path d="M3 8 C 50 2, 120 3, 197 6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

/** Small uppercase section label in the logo's thin geometric type. */
export function Eyebrow({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={`font-display text-xs font-semibold uppercase tracking-[0.32em] text-gold ${className}`}>{children}</p>
  );
}
