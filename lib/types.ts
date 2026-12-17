export type CategoryId = "caffetteria" | "brioche" | "mignon" | "gelateria";

export type StaffGroupId = "brioche" | "pasticcini" | "gelato" | "bevande" | "formati";

export type Customization = "coffee" | "gelato" | "none";

export type GelatoFormat = "cono" | "coppetta";
export type GelatoSize = "piccolo" | "medio" | "grande";

export type MilkType = "Normale" | "Senza Lattosio" | "Soia" | "Avena";

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: CategoryId;
  staffGroup: StaffGroupId;
  emoji: string;
  customization: Customization;
  /** Coffee drinks that contain milk (shows the milk selector). */
  hasMilk?: boolean;
  gelato?: { format: GelatoFormat; size: GelatoSize; maxFlavors: number };
  tag?: string;
  /** English texts (optional: falls back to the Italian ones). */
  nameEn?: string;
  descriptionEn?: string;
  tagEn?: string;
  /**
   * Allergen ids declared by the shop. `undefined` = NOT declared (never treat as "none").
   * An empty array means "declared: no allergens".
   */
  allergens?: string[];
  /** Optional photo (path under /public, or https URL). Falls back to the emoji. */
  image?: string;
  /** Hidden from the customer menu. */
  hidden?: boolean;
  /** Created from the staff menu editor. */
  custom?: boolean;
}

/** Fields the staff can edit on any item. `null` removes an override (e.g. allergens). */
export interface MenuEdit {
  name?: string;
  description?: string;
  nameEn?: string | null;
  descriptionEn?: string | null;
  tag?: string | null;
  price?: number;
  emoji?: string;
  image?: string | null;
  hidden?: boolean;
  allergens?: string[] | null;
}

export interface GelatoFlavor {
  id: string;
  name: string;
  note: string;
  /** Colour used as a "scoop" swatch. */
  swatch: string;
}

export interface Category {
  id: CategoryId;
  label: string;
  short: string;
  subtitle: string;
}

export interface LineOptions {
  milk?: MilkType;
  sugar?: string;
  temperature?: string;
  flavors?: string[];
  /** Flavour names at the time of ordering (flavours change daily; keeps old orders readable). */
  flavorNames?: string[];
  panna?: boolean;
}

export interface CartLine {
  lineId: string;
  itemId: string;
  name: string;
  emoji: string;
  unitPrice: number;
  qty: number;
  options: LineOptions;
}

export type OrderStatus = "inviato" | "in_preparazione" | "consegnato" | "annullato";

export interface Order {
  id: string;
  code: string;
  tableId: string;
  createdAt: number;
  updatedAt: number;
  lines: CartLine[];
  note: string;
  total: number;
  status: OrderStatus;
  /** True once the table has paid at the counter. Missing = still to pay. */
  paid?: boolean;
  paidAt?: number;
  /** Split bill "per prodotto": pieces of each line (by lineId) already paid. The order is `paid` once all are. */
  paidQty?: Record<string, number>;
  /** When the counter started preparing it / delivered it (for service-time stats). */
  startedAt?: number;
  deliveredAt?: number;
  archived?: boolean;
  cancelReason?: string;
  cancelledBy?: "cliente" | "banco";
}

export type CallKind = "cameriere" | "conto";

export interface StaffCall {
  id: string;
  tableId: string;
  kind: CallKind;
  at: number;
  done?: boolean;
}

export interface DayClosure {
  id: string;
  at: number;
  /** Start of the covered period. */
  from: number;
  revenue: number;
  unpaid: number;
  orders: number;
  cancelled: number;
  paidOrders: number;
  items: { name: string; qty: number }[];
}

/** Split bill "alla romana" for one table: the bill is divided in `parts` equal shares. */
export interface TableSplit {
  parts: number;
  /** Amounts of the shares already collected. */
  paid: number[];
  startedAt: number;
}

export const STATE_VERSION = 2;

export interface ShopState {
  version: number;
  /** Random id of the server store; lets clients detect a reset. */
  epoch: string;
  /** Monotonic revision, used to discard stale updates. */
  rev: number;
  /** Order sequence for human-readable order codes. */
  seq: number;
  /** Missing key or `true` = available, `false` = sold out. */
  availability: Record<string, boolean>;
  /** Remaining pieces per item. Missing key = unlimited. */
  stock: Record<string, number>;
  orders: Order[];
  calls: StaffCall[];
  closures: DayClosure[];
  menuEdits: Record<string, MenuEdit>;
  customItems: MenuItem[];
  /** The shop's gelato flavours ("gusti"). Missing = the default list in data/menuData.ts. */
  flavors?: GelatoFlavor[];
  /** Open "alla romana" splits, by table. */
  splits?: Record<string, TableSplit>;
}
