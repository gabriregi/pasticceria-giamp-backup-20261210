import type { CategoryId, MenuItem } from "@/lib/types";

export type Lang = "it" | "en";

export const ITEM_EN: Record<string, { name: string; description: string; tag?: string }> = {
  espresso: { name: "Espresso", description: "Our house blend: hazelnut crema, notes of cocoa and dried fruit." },
  "caffe-doppio": { name: "Double Espresso", description: "Two ristretti in a large cup, for those in a hurry to wake up." },
  "caffe-macchiato": { name: "Espresso Macchiato", description: "Espresso with a cloud of steamed milk." },
  cappuccino: { name: "Cappuccino", description: "Espresso and micro-foamed milk, served in a warm cup." },
  marocchino: { name: "Marocchino", description: "Bitter cocoa, espresso and milk foam in a small glass." },
  "latte-macchiato": { name: "Latte Macchiato", description: "Creamy hot milk “stained” with an espresso." },
  bicerin: {
    name: "Bicerin",
    description: "Coffee, dark chocolate and cream in layers.",
    tag: "Piedmontese tradition",
  },
  "cioccolata-calda": { name: "Hot Chocolate", description: "Thick, made with dark cocoa." },
  spremuta: { name: "Fresh Orange Juice", description: "Oranges squeezed to order." },
  "succo-pesca": { name: "Fruit Juice · Peach", description: "200 ml bottle." },
  "succo-ace": { name: "Fruit Juice · ACE", description: "Orange, carrot and lemon. 200 ml bottle." },
  "acqua-naturale": { name: "Still Water", description: "50 cl bottle." },
  "acqua-frizzante": { name: "Sparkling Water", description: "50 cl bottle." },

  "cornetto-vuoto": { name: "Plain Croissant", description: "Butter pastry, long natural leavening." },
  "cornetto-crema": { name: "Custard Croissant", description: "Filled to order with vanilla pastry cream." },
  "cornetto-pistacchio": {
    name: "Pistachio Croissant",
    description: "Bronte pistachio cream and toasted crumble.",
    tag: "Most popular",
  },
  "cornetto-cioccolato": { name: "Chocolate Croissant", description: "A heart of melted dark chocolate." },
  "cornetto-integrale": { name: "Wholemeal & Honey", description: "Wholemeal flour and wildflower honey." },
  veneziana: { name: "Veneziana", description: "Soft, with sugar crumble and pastry cream." },

  "bigne-crema": { name: "Cream Puff", description: "Choux pastry and pastry cream, light glaze." },
  "bigne-gianduia": {
    name: "Gianduia Cream Puff",
    description: "Gianduia cream with Piemonte IGP hazelnuts.",
    tag: "House special",
  },
  cannolo: { name: "Sicilian Cannolo", description: "Crisp shell filled to order with ricotta and candied fruit." },
  "tartelletta-frutta": { name: "Fruit Tartlet", description: "Shortcrust, cream and fresh seasonal fruit." },
  "bacio-di-dama": { name: "Bacio di Dama", description: "Two hazelnut shells joined by a chocolate heart." },
  cannoncino: { name: "Cannoncino", description: "Caramelised puff pastry and pastry cream." },

  "cono-piccolo": { name: "Small Cone", description: "Up to 2 flavours, artisan wafer cone." },
  "cono-medio": { name: "Medium Cone", description: "Up to 3 flavours, artisan wafer cone." },
  "cono-grande": { name: "Large Cone", description: "Up to 3 generous flavours." },
  "coppetta-piccola": { name: "Small Cup", description: "Up to 2 flavours." },
  "coppetta-media": { name: "Medium Cup", description: "Up to 3 flavours." },
  "coppetta-grande": { name: "Large Cup", description: "Up to 3 generous flavours." },
};

export const CATEGORY_EN: Record<CategoryId, { label: string; short: string; subtitle: string }> = {
  caffetteria: { label: "Coffee & Drinks", short: "Coffee", subtitle: "House blend, roasted in small batches" },
  brioche: { label: "Croissants & Pastries", short: "Pastries", subtitle: "Baked every morning in our workshop" },
  mignon: { label: "Mignon Pastries", short: "Mignon", subtitle: "Little masterpieces, sold by the piece" },
  gelateria: {
    label: "Artisan Gelato",
    short: "Gelato",
    subtitle: "Churned daily, with local ingredients",
  },
};

export const FLAVOR_EN: Record<string, { name: string; note: string }> = {
  "gusto-nocciola": { name: "Piemonte IGP Hazelnut", note: "Slowly roasted" },
  "gusto-pistacchio": { name: "Bronte Pistachio", note: "Pure paste" },
  "gusto-fiordilatte": { name: "Fior di Latte", note: "Fresh whole milk" },
  "gusto-cioccolato": { name: "Dark Chocolate", note: "70% extra dark" },
  "gusto-fragola": { name: "Strawberry", note: "Sorbet, dairy-free" },
  "gusto-crema-giamp": { name: "Crema Giamp", note: "House recipe" },
  "gusto-gianduia": { name: "Gianduia", note: "Chocolate and hazelnut" },
  "gusto-stracciatella": { name: "Stracciatella", note: "Dark chocolate flakes" },
  "gusto-limone": { name: "Lemon", note: "Sorbet, dairy-free" },
};

const OPTION_EN: Record<string, string> = {
  Normale: "Regular",
  "Senza Lattosio": "Lactose-free",
  Soia: "Soy",
  Avena: "Oat",
  "Senza zucchero": "No sugar",
  "Zucchero di canna": "Brown sugar",
  Dolcificante: "Sweetener",
  Tiepido: "Lukewarm",
  Bollente: "Extra hot",
};

export const optionLabel = (opt: string, lang: Lang) => (lang === "en" ? (OPTION_EN[opt] ?? opt) : opt);

export const itemName = (item: MenuItem, lang: Lang) =>
  lang === "en" ? (item.nameEn ?? ITEM_EN[item.id]?.name ?? item.name) : item.name;

export const itemDescription = (item: MenuItem, lang: Lang) =>
  lang === "en" ? (item.descriptionEn ?? ITEM_EN[item.id]?.description ?? item.description) : item.description;

export const itemTag = (item: MenuItem, lang: Lang) =>
  lang === "en" ? (item.tagEn ?? ITEM_EN[item.id]?.tag ?? item.tag) : item.tag;
