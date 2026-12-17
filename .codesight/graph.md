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
