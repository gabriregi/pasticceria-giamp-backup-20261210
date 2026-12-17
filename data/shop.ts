/**
 * Public-site content for Giamp Pasticceria (Bra).
 * Product names, fillings and copy come from the shop's own Instagram posts (Sep–Dec 2026).
 * To show a photo, drop it in /public/vetrina/ and set `image: "/vetrina/<file>.jpg"`.
 */

export const SHOP = {
  name: "Giamp Pasticceria",
  city: "Bra",
  region: "Piemonte",
  instagramHandle: "giamp_pasticceria",
  instagramUrl: "https://www.instagram.com/giamp_pasticceria/",
  /** WhatsApp catalogue: the "shop" the posts point to for pre-orders. */
  whatsappUrl: "https://wa.me/c/393274685908",
} as const;

export interface ShowcaseItem {
  name: string;
  /** Handwritten note under the name, like the chalk labels in the posts. */
  note: string;
  emoji: string;
  image?: string;
}

/** "In vetrina ora": Christmas Edition 2026 croissants (post of 5 Dec 2026). */
export const CROISSANTS: ShowcaseItem[] = [
  { name: "Il Cappello di Babbo", note: "crema pasticcera e confettura di lampone", emoji: "🎅" },
  { name: "Rudolph", note: "cioccolato caramellato e caramello salato", emoji: "🦌" },
  { name: "Il Fiocco", note: "crema al cioccolato e arancia", emoji: "🎀" },
];

/** Panettoni 2026 (post of 10 Nov 2026). The post lists these five. */
export const PANETTONI: { name: string; note: string }[] = [
  { name: "L'Intramontabile", note: "caramello e albicocche" },
  { name: "Il Tradizionale", note: "arancia e uvetta" },
  { name: "Il Persi pien", note: "pesche e cioccolato" },
  { name: "Lo Special", note: "marroni e mirtilli" },
  { name: "Il Pop", note: "cioccolato, arachidi e caramello" },
];

export const GIFTS: { title: string; line: string; detail: string; emoji: string; image?: string }[] = [
  {
    title: "Calendario dell'Avvento",
    line: "Anche per i grandi.",
    detail: "24 caselline di praline dalle forme insolite: arachidi, mandorle, lamponi, chicchi di caffè. Fino a esaurimento.",
    emoji: "🗓️",
  },
  {
    title: "Nove cioccolatini",
    line: "Talmente buoni da far tacere i parenti.",
    detail: "Perché anche l'ipocrisia, se ben impacchettata, fa la sua figura.",
    emoji: "🎁",
  },
  {
    title: "Monoporzioni natalizie",
    line: "Cinque ottimi motivi per non aspettare il 25.",
    detail: "In vetrina tutti i giorni. Prenotandole dallo shop sei sicuro di trovarle a ogni ora.",
    emoji: "🎄",
  },
];

export const ALL_YEAR: { title: string; line: string; emoji: string }[] = [
  { title: "Colazioni", line: "Che valgono la sveglia. Croissant che cambiano con le stagioni.", emoji: "🥐" },
  { title: "Torte personalizzate", line: "Pensate per la tua occasione, su prenotazione.", emoji: "🎂" },
  { title: "Matrimoni", line: "Torte e dolci per il giorno più importante.", emoji: "💍" },
  { title: "Corsi", line: "Le mani in pasta, in laboratorio con noi.", emoji: "👩‍🍳" },
  { title: "AperiBox", line: "Box da aperitivo, da portare dove vuoi.", emoji: "🥂" },
];
