# Screenshots

Every screen in docs/04 §3, in the "Indigo Batik Cap" design (redesign R-01 to R-05), captured on
2026-12-02 from main `744cc93`.

- **Data:** the demo state from README "Running the demo": `db:seed`, `seed:orders` (about 2,000
  seeded orders) and `reco:run`, in a separate database. All names, prices and orders are demo data,
  not the shop's real data.
- **Build:** a production build (`npm run build` + `npm run start`), so no development overlay shows.
- **Sizes:** each surface at the size it is used on.
  - Customer: phone, 390 × 844 at 2.6× pixel density.
  - Counter: tablet, 1280 × 800.
  - Board: TV, 1920 × 1080.
  - Owner: laptop, 1440 × 900, plus a few phone views at 390 × 844.
- **Full page:** files ending in `-full-page` show the whole scrolling page; the others show the
  first screen.

## Customer (`customer/`)

| Screen | Files |
|---|---|
| C-01 Menu | `C-01-menu`, `C-01-menu-full-page`, `C-01-menu-with-cart-bar` |
| C-02 Item options | `C-02-item-options` |
| C-03 Cart | `C-03-cart`, `C-03-cart-empty` |
| C-04 Recommendation sheet | `C-04-recommendation-sheet` (Croissant from the rule Kopi Susu Gula Aren → Croissant) |
| C-05 Payment (QRIS, mock) | `C-05-payment-qris` |
| C-06 Order status | `C-06-order-status-paid`, `-preparing`, `-ready` |
| C-07 Receipt | `C-07-receipt` |
| C-08 Edge states | `C-08-invalid-qr`, `-ordering-closed`, `-sold-out-at-checkout`, `-price-changed`, `-payment-expired` |

## Counter (`counter/`)

| Screen | Files |
|---|---|
| S-01 Staff select, PIN, lock overlay | `S-01-staff-select`, `S-01-pin-entry`, `S-01-lock-overlay` |
| S-02 Counter | `S-02-counter-queue`, `S-02-counter-with-cart` |
| S-03 Item customization | `S-03-item-customization` |
| S-04 Charge (QRIS on the tablet) | `S-04-charge-qris`, `S-04-payment-success` |
| S-05 Manual payment confirmation | `S-05-manual-payment` |
| S-06 Order detail | `S-06-order-detail` |
| S-07 Owner PIN | `S-07-owner-pin` |
| S-08 Sold-out panel | `S-08-sold-out-panel` |
| S-09 Quick restock | `S-09-quick-restock` |
| S-10 Kitchen display | `S-10-kitchen-display` |

## Queue board (`board/`)

| Screen | Files |
|---|---|
| T-01 Queue board | `T-01-queue-board-empty`, `T-01-queue-board`, `T-01-queue-board-number-ready` (the amber 5-second highlight) |

## Owner (`owner/`)

| Screen | Files |
|---|---|
| Navigation on a phone | `O-00-phone-more-menu` (the "Lainnya" sheet) |
| O-01 Login | `O-01-login` |
| O-02 Dashboard | `O-02-dashboard`, `O-02-dashboard-full-page`, `O-02-dashboard-phone` (period: 7 hari terakhir) |
| O-03 Menu | `O-03-menu`, `O-03-menu-item-panel`, `O-03-menu-item-options`, `O-03-categories`, `O-03-menu-phone` |
| O-04 Modifier groups | `O-04-modifier-groups`, `O-04-option-panel` |
| O-05 Ingredients and stock | `O-05-ingredients`, `O-05-new-ingredient`, `O-05-suppliers`, `O-05-ingredients-phone` |
| O-06 Recipe editor | `O-06-recipe-editor` |
| O-07 Restock | `O-07-restock` |
| O-08 Stock count | `O-08-stock-count` |
| O-09 HPP and margin | `O-09-hpp-margin`, `O-09-hpp-margin-phone` |
| O-10 Stock variance | `O-10-stock-variance` (empty: no stock count has been saved in the demo data) |
| O-11 Recommendations | `O-11-recommendations` |
| O-12 Orders and refunds | `O-12-orders-refunds`, `O-12-order-detail` |
| O-13 Users and devices | `O-13-users-devices`, `O-13-new-user` |
| O-14 Settings | `O-14-settings`, `O-14-settings-full-page` |
| O-15 Audit log | `O-15-audit-log` |
| O-16 QR codes | `O-16-qr-codes`, `O-16-new-qr-code` |
