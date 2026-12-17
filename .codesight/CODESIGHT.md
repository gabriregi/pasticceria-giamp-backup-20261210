# pasticceria-giamp — AI Context Map

> **Stack:** next-app | none | react | typescript

> 10 routes | 0 models | 39 components | 14 lib files | 9 env vars | 1 middleware
> **Token savings:** this file is ~0 tokens. Without it, AI exploration would cost ~0 tokens. **Saves ~0 tokens per conversation.**
> **Last scanned:** 2026-12-10 11:20 — re-run after significant changes

---

# Routes

## CRUD Resources

- **`/api/staff/login`** GET | POST | DELETE/:id → Login

## Other Routes

- `POST` `/api/command` → out: { ok, reason, error } [auth]
- `GET` `/api/config` → out: { demo, tables, requireKey }
- `GET` `/api/events` [cache]
- `GET` `/api/health` → out: { ok, rev, uptimeSec }
- `GET` `/api/staff/report` → out: { error } [auth]
- `GET` `/api/staff/tables` → out: { error } [auth]
- `GET` `/api/state`

---

# Components

- **DemoPage** — `app\demo\page.tsx`
- **RootLayout** — `app\layout.tsx`
- **HomePage** — `app\page.tsx`
- **StaffPage** — `app\staff\page.tsx`
- **QrPage** — `app\staff\qr\page.tsx`
- **TablePage** — props: params, searchParams — `app\table\[tableId]\page.tsx`
- **Brand** — props: size, tone, subtitle — `components\Brand.tsx`
- **CartDrawer** [client] — props: tableId, lines, unavailable, note, onNoteChange, onQty, onRemoveUnavailable, onSubmit, submitting, blockedReason — `components\customer\CartDrawer.tsx`
- **CategoryTabs** [client] — props: categories, active, onSelect — `components\customer\CategoryTabs.tsx`
- **CoffeeCustomizer** [client] — props: item, available, onConfirm — `components\customer\CoffeeCustomizer.tsx`
- **PillGroup** [client] — props: label, options, value, onChange, hint, format — `components\customer\controls.tsx`
- **QtyStepper** [client] — props: value, onChange, min, max, size, label — `components\customer\controls.tsx`
- **CustomerApp** [client] — props: tableId, orderingBlocked — `components\customer\CustomerApp.tsx`
- **GelatoBuilder** [client] — props: initialItem, isAvailable, onConfirm — `components\customer\GelatoBuilder.tsx`
- **MenuItemCard** [client] — props: item, available, flash, qtyInCart, left, allergensUnknown, onAdd — `components\customer\MenuItemCard.tsx`
- **OrderStatusView** [client] — props: order, justSent, waitMin, onClose, onCancel — `components\customer\OrderStatusView.tsx`
- **OrderTracker** [client] — props: status, compact — `components\customer\OrderTracker.tsx`
- **TableShell** [client] — props: table, urlKey — `components\customer\TableShell.tsx`
- **DemoLauncher** [client] — `components\landing\DemoLauncher.tsx`
- **ModeSwitcher** [client] — props: className — `components\ModeSwitcher.tsx`
- **RegisterSW** [client] — `components\RegisterSW.tsx`
- **ChalkArrow** — props: direction, className — `components\site\Chalk.tsx`
- **ChalkUnderline** — props: className — `components\site\Chalk.tsx`
- **Eyebrow** — props: className — `components\site\Chalk.tsx`
- **ShopHome** — `components\site\ShopHome.tsx`
- **AvailabilityPanel** [client] — props: menu, flavors, stock, isAvailable, flashIds, onToggle, onSetStock, onResetMorning — `components\staff\AvailabilityPanel.tsx`
- **ClosurePanel** [client] — props: state, demo, onClose, onCloseDay, onResetDemo — `components\staff\ClosurePanel.tsx`
- **FlavorManager** [client] — `components\staff\FlavorManager.tsx`
- **MenuEditorPanel** [client] — props: menu, onEdit, onAdd, onRemove — `components\staff\MenuEditorPanel.tsx`
- **OrdersPanel** [client] — props: orders, calls, splits, highlightIds, onAdvance, onSetStatus, onArchive, onUnarchive, onSetPaid, onCancel — `components\staff\OrdersPanel.tsx`
- **QrSheet** [client] — `components\staff\QrSheet.tsx`
- **ReportPanel** [client] — props: closures, onClose — `components\staff\ReportPanel.tsx`
- **SplitBillDialog** [client] — props: tableId, onClose — `components\staff\SplitBillDialog.tsx`
- **StaffDashboard** [client] — props: demo, onLogout — `components\staff\StaffDashboard.tsx`
- **StaffGate** [client] — `components\staff\StaffGate.tsx`
- **BottomSheet** [client] — props: open, onClose, label, footer, hideClose — `components\ui\BottomSheet.tsx`
- **ToastStack** [client] — props: toasts, onDismiss, className — `components\ui\Toasts.tsx`
- **ShopProvider** [client] — props: scope — `context\ShopContext.tsx`
- **LangProvider** [client] — `lib\i18n.tsx`

---

# Libraries

- `data\allergens.ts`
  - function allergenLabel
  - const ALLERGENS: { id: string; it: string; en: string }[]
  - const ALLERGEN_IDS
- `data\menuData.ts`
  - function getItem
  - function getFlavor
  - const CATEGORIES: Category[]
  - const MENU_ITEMS: MenuItem[]
  - const GELATO_FLAVORS: GelatoFlavor[]
  - const STAFF_GROUPS: { id: StaffGroupId; label: string; hint: string }[]
  - _...6 more_
- `data\menuEn.ts`
  - function optionLabel
  - function itemName
  - function itemDescription
  - function itemTag
  - type Lang
  - const ITEM_EN: Record<string, { name: string; description: string; tag?: string }>
  - _...2 more_
- `lib\chime.ts` — function unlockAudio: () => void, function playChime: () => void
- `lib\commands.ts`
  - function sanitizeEdit: (raw) => MenuEdit | null
  - function evaluateCommand: (state, raw, ctx) => CommandOutcome
  - interface WireLine
  - interface CommandContext
  - type Command
  - type FailReason
  - _...4 more_
- `lib\format.ts`
  - function formatTime: (ts) => void
  - function timeAgo: (ts, now) => void
  - function describeOptions: (line, lang) => string[]
  - function makeId: (prefix) => void
  - function formatEuro
  - function statusLabel
  - _...5 more_
- `lib\print.ts` — function printOrder: (order) => void
- `lib\report.ts`
  - function zonedMidnight: (year, month, day, tz) => void
  - function zonedDateKey: (ts, tz) => void
  - function resolvePeriod: (kind, opts) => Period | null
  - function lineDetails: (options) => void
  - function buildDetailedReport: (input) => DetailedReport
  - function fmtDate
  - _...10 more_
- `lib\server\auth.ts`
  - function tableKeyOk: (secret, tableId, key?) => void
  - function pinOk: (pin) => void
  - function makeStaffCookie: (secret, secure) => void
  - function isStaffRequest: (req, secret) => void
  - function pinThrottle: (ip) => void
  - function tableKey
  - _...3 more_
- `lib\server\reportArchive.ts` — function saveClosureSnapshot: (closure, allOrders, allCalls) => void, function collectHistory: (live, from, to) => void
- `lib\server\reportExcel.ts` — function buildReportWorkbook: (r) => Promise<Buffer>
- `lib\server\store.ts` — function getStore: () => Store
- `lib\server\viewer.ts` — function viewerFor: (req, table?, key?) => Viewer, const noStore
- `lib\shop.ts`
  - function applyEdit: (item, edit) => MenuItem
  - function buildMenu: (state, "menuEdits" | "customItems">) => MenuItem[]
  - function unitPriceFor: (item, options) => void
  - function effectiveAvailability: (state, "availability" | "stock">) => Record<string, boolean>
  - function lineIsAvailable: (availability, boolean>, line, "itemId" | "options">) => void
  - function paidValue: (o) => number
  - _...19 more_

---

# Config

## Environment Variables

- `APP_SECRET` **required** — .env.example
- `DATA_DIR` (has default) — lib\server\config.ts
- `DOMAIN` (has default) — .env.example
- `NEXT_PUBLIC_SHOW_DEMO` **required** — components\ModeSwitcher.tsx
- `NODE_ENV` **required** — components\ModeSwitcher.tsx
- `REQUIRE_TABLE_KEY` (has default) — .env.example
- `SHOP_TZ` (has default) — lib\server\config.ts
- `STAFF_PIN` **required** — .env.example
- `TABLE_COUNT` (has default) — .env.example

## Config Files

- `.env.example`
- `Dockerfile`
- `docker-compose.yml`
- `next.config.ts`
- `tsconfig.json`

## Key Dependencies

- next: ^15.5.0
- react: ^19.1.0

---

# Middleware

## auth
- auth — `lib\server\auth.ts`

---

# Dependency Graph

## Most Imported Files (change these carefully)

- `components\customer\controls.tsx` — imported by **3** files
- `lib\server\config.ts` — imported by **3** files
- `components\customer\OrderTracker.tsx` — imported by **2** files
- `components\staff\ReportPanel.tsx` — imported by **2** files
- `components\customer\CartDrawer.tsx` — imported by **1** files
- `components\customer\CategoryTabs.tsx` — imported by **1** files
- `components\customer\CoffeeCustomizer.tsx` — imported by **1** files
- `components\customer\GelatoBuilder.tsx` — imported by **1** files
- `components\customer\MenuItemCard.tsx` — imported by **1** files
- `components\customer\OrderStatusView.tsx` — imported by **1** files
- `components\customer\useCart.ts` — imported by **1** files
- `components\customer\CustomerApp.tsx` — imported by **1** files
- `components\site\Chalk.tsx` — imported by **1** files
- `components\staff\FlavorManager.tsx` — imported by **1** files
- `components\staff\SplitBillDialog.tsx` — imported by **1** files
- `components\staff\AvailabilityPanel.tsx` — imported by **1** files
- `components\staff\ClosurePanel.tsx` — imported by **1** files
- `components\staff\MenuEditorPanel.tsx` — imported by **1** files
- `components\staff\OrdersPanel.tsx` — imported by **1** files
- `components\staff\StaffDashboard.tsx` — imported by **1** files

## Import Map (who imports what)

- `components\customer\controls.tsx` ← `components\customer\CartDrawer.tsx`, `components\customer\CoffeeCustomizer.tsx`, `components\customer\GelatoBuilder.tsx`
- `lib\server\config.ts` ← `lib\server\auth.ts`, `lib\server\reportArchive.ts`, `lib\server\store.ts`
- `components\customer\OrderTracker.tsx` ← `components\customer\CustomerApp.tsx`, `components\customer\OrderStatusView.tsx`
- `components\staff\ReportPanel.tsx` ← `components\staff\ClosurePanel.tsx`, `components\staff\StaffDashboard.tsx`
- `components\customer\CartDrawer.tsx` ← `components\customer\CustomerApp.tsx`
- `components\customer\CategoryTabs.tsx` ← `components\customer\CustomerApp.tsx`
- `components\customer\CoffeeCustomizer.tsx` ← `components\customer\CustomerApp.tsx`
- `components\customer\GelatoBuilder.tsx` ← `components\customer\CustomerApp.tsx`
- `components\customer\MenuItemCard.tsx` ← `components\customer\CustomerApp.tsx`
- `components\customer\OrderStatusView.tsx` ← `components\customer\CustomerApp.tsx`

---

_Generated by [codesight](https://github.com/Houseofmvps/codesight) — see your codebase clearly_