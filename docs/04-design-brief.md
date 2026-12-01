# Binary Brew — Design Brief

| | |
|---|---|
| Version | 0.1 (draft) |
| Date | 2026-10-08 |
| Related | [01 PRD](01-product-requirements.md) · [03 App Flow](03-app-flow.md) · [02 Tech](02-technical-requirements.md) |

This brief is for implementing the UI (it was first written for the Figma Hi-Fi prototype; since the redesign, §4 and the code are the design source). Screen IDs match the [App Flow](03-app-flow.md). UI language is **Indonesian** (D20); this document is in English, and the Indonesian copy is listed in §9.

> **About the earlier concept mockup.** The interactive mockup produced earlier in the project predates several decisions: it shows a cash payment option (removed, D11), has no order-number-only rule (D19), uses secondary text and price colours that fail contrast (see §4.2), and treats POS and kitchen as separate screens (combined into one Counter screen, D21). Redraw from this brief rather than copying it.

---

## 1. Design principles

1. **Rush-hour first.** Every Counter interaction must work with one hand, wet hands and a queue watching. Fewer taps beat more features.
2. **One obvious next action.** Each screen has one primary button; everything else is secondary.
3. **Say what happened and what to do next.** Errors and empty states always give an instruction in plain Indonesian.
4. **Numbers are the interface.** The order number is the customer's identity; make it the largest thing on every status screen and on the TV board.
5. **Honest, calm, warm.** Coffee-shop warmth, no dark patterns: recommendations are a quiet suggestion, never a blocker.
6. **Accessible by default.** Contrast, target size and focus states are requirements, not polish.

## 2. Surfaces and devices

| Surface | Device and size | Orientation | Input | Notes |
|---|---|---|---|---|
| Customer | Phone 360–430 px wide | Portrait | Touch | Mid-range Android and iPhone browsers; no install; works on slow 4G |
| Counter | Tablet, design at 1280×800, support down to 1024×768 | Landscape | Touch, one hand | Targets ≥ 56 px; high contrast; runs all day |
| Kitchen display (Phase 3) | Tablet or monitor, 1280×800 or larger | Landscape | Touch | Barista view only |
| Queue board | TV or monitor, 1920×1080 | Landscape | None | Readable from about 5 m |
| Owner | Phone, tablet or laptop | Responsive | Touch and mouse | Tables collapse to cards on phones |

## 3. Screen inventory

| ID | Screen | Surface | Phase | Purpose |
|---|---|---|---|---|
| C-01 | Menu | Customer | 1 | Browse by category, see price and availability, "Pesanan saya" list |
| C-02 | Item customization sheet | Customer | 1 | Choose size, sugar, ice, add-ons with live price |
| C-03 | Cart | Customer | 1 | Review lines, change quantity, total |
| C-04 | Recommendation sheet | Customer | 1 | Offer up to 2 extra items before paying |
| C-05 | Payment (QRIS) | Customer | 1 | Show QR, amount, countdown |
| C-06 | Order status | Customer | 1 | Order number and live status |
| C-07 | Receipt | Customer | 1 | Digital receipt |
| C-08 | Edge states | Customer | 1 | Invalid QR, shop closed, sold out at checkout, payment expired, price changed |
| S-01 | Staff select and PIN, lock overlay | Counter | 1 | Identify who is working |
| S-02 | Counter (menu + cart left, queue right) | Counter | 1 | Take walk-in orders and work the queue |
| S-03 | POS item customization | Counter | 1 | Same as C-02, tablet-sized |
| S-04 | Charge: QRIS on tablet | Counter | 1 | Customer scans from the tablet |
| S-05 | Manual payment confirmation | Counter | 1 | Static-QR fallback with reference and note |
| S-06 | Order detail | Counter | 1 (void in 3) | Items, status actions, receipt, void |
| S-07 | Owner PIN elevation | Counter | 1 | Authorise a sensitive action |
| S-08 | Sold-out panel | Counter | 1 | Toggle availability fast |
| S-09 | Quick restock | Counter | 2 | Record a delivery |
| S-10 | Kitchen display | Counter | 3 | Barista-only queue |
| T-01 | Queue board | TV | 1 | Preparing and Ready numbers |
| O-01 | Owner login | Owner | 1 | Email and password |
| O-02 | Dashboard | Owner | 1 basic / 3 | Today at a glance |
| O-03 | Menu management | Owner | 1 | Items, categories, price, promote, sold-out |
| O-04 | Modifier groups | Owner | 2 | Groups and options with price and ingredient deltas |
| O-05 | Ingredients and stock levels | Owner | 2 | Stock, minimum, cost |
| O-06 | Recipe editor | Owner | 2 | Ingredients per menu item, HPP preview |
| O-07 | Restock entry | Owner | 2 | Record purchases |
| O-08 | Stock count | Owner | 3 | Weekly count with reasons |
| O-09 | HPP and margin report | Owner | 2 | Cost, margin per item |
| O-10 | Stock variance report | Owner | 3 | Theoretical vs actual |
| O-11 | Recommendation settings and performance | Owner | 3 | Weights, promote, acceptance |
| O-12 | Orders and refunds | Owner | 3 | Search, receipt, mark refund processed |
| O-13 | Users and devices | Owner | 1 basic / 3 | Roles, PIN reset, register device |
| O-14 | Settings | Owner | 1 basic / 3 | Tax, expiry, toggles |
| O-15 | Audit log | Owner | 3 | Who did what |
| O-16 | QR codes | Owner | 3 | Tokens, rotate, download |

## 4. Visual language

The visual language is **Indigo Batik Cap** (redesign R-01, chosen 2026-12-01; the direction contract is in `.impeccable/surfaces/`). The logo's white line mark is printed like a batik cap stamp on deep blue fields: indigo and the logo's blue own whole regions (headers, rails, bars, the order-number field), content sits on a cool off-white ground in white cards, and numbers are set in the logo's monospace. The code (`src/app/globals.css`, the shared components) and this section are the design source; the Figma file z0JS6kZeYkF6h1aB6BUDnT shows the earlier coffee-brown design and is kept for reference only.

### 4.1 Brand

The logo (DQ1) is the owner's round badge: a logo-blue circle with the white "0}0" mark (two zeros joined by a curly brace that drops below the baseline), "binary" in light monospace and "{brew}" in italic monospace. It was redrawn as SVG and approved by the owner on 2026-12-01.

- `BrandMark` (`src/components/brand-mark.tsx`): the 0}0 mark as line art in `currentColor`; `BrandBadge`: the mark in white on a `brand` circle.
- `BrandWordmark`: the badge, then "binary" over "{brew}" in `font-mono`. Theme `light` on white or `bg` (text `brand-dark`), `dark` on indigo fields and the board (text `on-brand`). The visible text is its accessible name.
- Favicon and app icon: `src/app/icon.svg`, the badge alone.
- Clear space around the badge is at least a quarter of its diameter; never recolour the badge, stretch it or put it on `signal`.

### 4.2 Colour tokens

Contrast ratios were calculated against WCAG 2.1 (AA needs 4.5:1 for normal text, 3:1 for large text and UI shapes).

| Token | Hex | Use | Pair and ratio |
|---|---|---|---|
| `bg` | `#F2F5FC` | Page background (cool off-white) | — |
| `surface` | `#FFFFFF` | Cards, sheets, dialogs | — |
| `surface-sunken` | `#E6ECF8` | Wells, pressed secondary button, completed chip | `ink` 13.3:1, `ink-muted` 5.7:1 |
| `ink` | `#13204A` | Primary text | on `bg` 14.4:1, on `surface` 15.8:1 |
| `ink-muted` | `#4E5A7E` | Secondary text | on `bg` 6.2:1, on `surface` 6.8:1 |
| `line` | `#D5DDEE` | Dividers; never the only edge of a control | — |
| `border-strong` | `#6F7B9E` | Input and secondary-button borders, empty PIN dots | UI shape on `surface` 4.2:1, on `bg` 3.9:1 |
| `brand` | `#3563C0` | The logo's blue: primary buttons, links, rails, focus ring | white on `brand` 5.7:1; `brand` text on `surface` 5.7:1, on `bg` 5.2:1 |
| `brand-pressed` | `#2B52A3` | Pressed primary button | white 7.4:1 |
| `brand-dark` | `#1B2C6E` | Indigo fields: headers, cart bar, order-number field | white 12.9:1 |
| `on-brand` | `#FFFFFF` | Text and icons on `brand`, `brand-dark`, `danger`, `success` | see those rows |
| `on-brand-muted` | `#DCE4F7` | Secondary text on indigo | on `brand-dark` 10.1:1 (on `brand` only 4.5:1: avoid) |
| `select` | `#E2EAFB` | Selected and pressed rows, pressed ghost button, letter tiles | `ink` 13.0:1 |
| `price` | `#24418F` | Prices | on `surface` 9.4:1, on `bg` 8.6:1 |
| `signal` | `#E9A23B` | **One colour, one meaning:** an order's own moment (the customer's own order and its ready state, a new order on the Counter, ready on the board). A fill, or text on indigo; **never text on white** (2.2:1) | `ink` on `signal` 7.3:1, `brand-dark` on `signal` 5.9:1, `signal` on `brand-dark` 5.9:1 |
| `signal-soft` | `#FCEFD9` | Background of the ready chip and own-order notes | `on-signal-soft` 6.6:1 |
| `on-signal-soft` | `#7A4A00` | Text on `signal-soft` | see above |
| `danger` | `#B3261E` | Errors, destructive | text on white 6.5:1; white on `danger` 6.5:1 |
| `danger-pressed` | `#8F1E18` | Pressed destructive button | white 8.9:1 |
| `danger-soft` | `#FBE1DE` | Danger alert background | `danger` 5.3:1 |
| `success` | `#1E7044` | Success buttons and confirmations | white on `success` 6.1:1, text on white 6.1:1 |
| `success-soft` | `#DCF1E4` | Success alert background | `success` 5.1:1 |
| `info` | `#2B52A3` | Neutral information | text on `surface` 7.4:1, on `bg` 6.8:1 |
| `info-soft` | `#E2EAFB` | Info alert background, "Baru" (paid) chip | `info` 6.1:1 |

Amber appears nowhere else: not for category tabs, links, warnings or decoration. Warnings that are not an order's moment use `danger` or `info`.

Status chips (background / text): **Waiting** `surface-sunken` / `ink` (13.3:1) · **Paid ("Baru")** `info-soft` / `info` (6.1:1) · **Preparing** `#E2EAFB` / `#2B52A3` (6.1:1) · **Ready** `signal-soft` / `on-signal-soft` (6.6:1) · **Completed** `surface-sunken` / `ink-muted` (5.7:1) · **Expired** `#ECEEF3` / `#4B5160` (6.8:1) · **Voided** `#FBE1DE` / `#9B2A21` (6.2:1). Never rely on colour alone: every chip has a text label and an icon.

Queue board (fixed indigo theme): background `#0E1940`; text `#FFFFFF` (17.1:1); Preparing numbers `#9DBBFF` (8.9:1); Ready numbers and the ready frame `#F2B24C`, the board's signal (9.1:1); secondary text `#A8B5DB` (8.4:1). Tiles: Preparing `#1B2C6E` (text 12.9:1, numbers 6.7:1, secondary text 6.3:1), Ready `#2A2F5E` (numbers 6.8:1).

Dark mode for customer and owner screens is optional (Phase 3); the Counter and the board each have a single fixed theme.

### 4.3 Typography

| Role | Font | Notes |
|---|---|---|
| UI and body | System UI stack (`-apple-system`, `Segoe UI`, `Roboto`, `Noto Sans`) | Nothing to download; fast on the LAN |
| Numbers, prices, table and order numbers, the logo | Roboto Mono (`font-mono`), variable 300–700, upright and italic, Latin subset | The logo's lettering. Bundled in `src/app/fonts` and served by the app through `next/font/local`, so it works without internet. `font-mono` always sets `tabular-nums`. Monospace is for numbers and data only, never as decoration |

| Style | Size / weight | Where |
|---|---|---|
| Display | 56–96 px; mono medium (500) on C-06 (the token still defaults to 800 for screens not yet redesigned) | Order number on C-06, S-04 |
| Board number | Ready 150 px, Preparing 112 px, mono bold 700, no tracking (at 1920 px wide; scales with the screen) | T-01 |
| Owner stat | 28 px on a laptop (24 px below); mono medium for figures | O-02 stat cards |
| H1 | 24 px / 700 | Screen titles |
| H2 | 18 px / 700 | Section titles |
| Body | 16 px / 400 | Default (never below 16 px on customer inputs, to prevent iOS zoom) |
| Caption | 13 px / 400 | Metadata, never for critical information |
| Counter body | 18 px / 500 | Tablet text |
| Display M | 40 px / 800 | Secondary large numbers |
| Amount | 40 px, mono medium (token `text-amount`); at large text sizes it grows only until the digits would overflow a 360 px phone (P3-08; floor lowered for mono digits in R-02) | C-05 amount |
| Button label | 16 px / 600; Counter 18 px / 600 | Button text |
| Counter title | 22 px / 700 | Counter section titles, menu tiles |
| Counter number | 32 px / 800 | Queue numbers on order cards, PIN keys |
| Owner body | 14 px / 400 | Owner tables (laptop); customer screens stay at 16 px |

Numbers in mono use medium weight (500), never bold, so they read as the logo's lettering rather than a terminal; the amber cart count and the board numbers (TV only, read from 5 m; owner decision in R-04) are the bold exceptions. R-02 to R-04 moved the customer, Counter and board screens to mono; R-05 moves the owner pages.

### 4.4 Shape, spacing, depth

- 4 px spacing grid (4, 8, 12, 16, 24, 32, 48).
- Radii: 8 (inputs), 12 (cards, buttons), 16 (PIN keys, large tiles), 20 (sheets), 999 (pills, chips, the logo badge).
- One elevation for cards (subtle), one for sheets, one for dialogs; no heavy shadows. Card `0 1px 2px` + `0 2px 8px` at 6 % `ink`; sheet `0 -4px 24px` at 14 % `ink`; dialog `0 12px 32px` at 18 % + `0 2px 6px` at 8 % `ink`.
- Icons: Lucide (outline, 2 px stroke), 24 px default; never icon-only buttons without a label on the Counter.
- Browser surfaces carry the palette: text selection is `brand` with white text, the caret is `brand`, scrollbars use `border-strong`. The focus ring (`focus-ring`) is 3 px `brand` outside a 2 px white band, so it reads on white and on indigo. Where an indigo region holds white controls (the owner sidebar and phone top bar), it sets `--focus-color` to `on-brand` and `--focus-gap` to `brand-dark`, so the ring stays visible around a white pill.

### 4.5 Imagery

Menu photos optional per item. When missing, show a `select` tile with the first letter in `price`. Photos are WebP, 4:3, ≤ 100 KB, with `alt` text equal to the item name.

### 4.6 The motif

The `motif` utility prints the 0}0 mark as a faint half-drop repeat (96 × 80 px tile, 8 % of the field's text colour) behind an element's content, like a batik cap stamp on cloth. On the TV board the tile doubles (192 × 160 px) at 5 %, so it reads as stamps from across the room. Use it only on `brand-dark` or `brand` fields (headers, the cart bar, the order-number field, the board), never behind cards, body text or inputs, and at most once per screen region. It is decoration: it never carries meaning and assistive technology ignores it.

## 5. Components

| Component | Variants and states |
|---|---|
| Button | Primary, secondary, destructive, ghost; default, pressed, disabled, loading. Sizes: customer 48 px high, Counter 56–64 px |
| Menu card | With photo, without photo (letter tile), sold out (greyed tile, muted price, mono "HABIS" tag, disabled button), promoted (small "Rekomendasi" tag). Prices in mono |
| Category rail | Sticky logo-blue band of pills, horizontal scroll; the selected pill lifts to white with indigo text |
| Quantity stepper | − / count / +; minimum 44 px targets |
| Modifier group | Radio list (max 1) or checkbox list (max > 1); shows "Wajib pilih" when min ≥ 1; price delta on the right |
| Bottom sheet | Drag handle, title, content, sticky action bar |
| Cart bar | Indigo bar floating at the bottom with the motif: the amber item count (the customer's own order), "Lihat keranjang", the mono total and a chevron |
| Logo band | Compact indigo band with the wordmark, on customer screens without another header (C-08, empty cart) |
| Status chip | Waiting, Paid ("Baru"), Preparing, Ready, Completed, Expired, Voided; sizes S and L |
| Order card (Counter) | New (highlight pulse for 5 s), preparing, ready; shows number, items, age in minutes, one primary action |
| Queue number tile (board) | Preparing and Ready variants |
| PIN pad | 3×4 keys, 72 px, dots display, error shake, lockout message |
| Toast | Success, error; auto-dismiss 4 s, never covers the primary button |
| Data table (owner) | Sortable columns, sticky header, collapses to cards on phones |
| Empty state | Icon, one sentence, one action |
| Skeleton | For menu and lists while loading |

## 6. Layouts

### 6.1 Customer (portrait)

- Single column, 16 px side gutters, content max width 480 px centred on larger screens.
- Indigo bands and the category rail run edge to edge; the content column stays 480 px wide.
- C-01: an indigo header band with the motif (logo badge, shop name, table in mono, "Pesanan saya", the greeting "Mau pesan apa hari ini?") scrolls away; the logo-blue category rail sticks; the indigo cart bar floats at the bottom once the cart has items.
- C-03 has a compact sticky indigo band with the back link and title; C-05 an indigo band with the title, amount and countdown, the QR card overlapping it.
- Safe-area padding at the bottom for iPhone home indicator.

### 6.2 Counter (landscape, 1280×800)

```
┌───────────────────────────────────────────────────────────────────────────┐
│ Binary Brew   [Andi ▾ locked in 2:41]    Habis  Restock   Pesanan hari ini │  header 64 px
├──────────────────────────────┬────────────────────────────────────────────┤
│ MENU (60 %)                  │ ANTREAN (40 %)                             │
│ category chips               │  Baru (3)   Diproses (2)   Siap (1)        │
│ item grid, 3 columns         │  ┌─────────────────────────────┐           │
│ ┌──────┐┌──────┐┌──────┐     │  │ #014  Kopi Susu x2          │ [Mulai]   │
│ │ Kopi ││ Es   ││ Cro- │     │  │       Croissant x1   3 mnt  │           │
│ │ Susu ││ Teh  ││ issant│    │  └─────────────────────────────┘           │
│ └──────┘└──────┘└──────┘     │  ┌─────────────────────────────┐           │
│                              │  │ #013  Es Teh x1      5 mnt  │ [Siap]    │
│ KERANJANG (bottom of left)   │  └─────────────────────────────┘           │
│ 2 item  Rp 40.000  [Bayar]   │                                            │
└──────────────────────────────┴────────────────────────────────────────────┘
```

- The header is an indigo band with the motif (R-03): white wordmark, the staff chip (lock countdown in mono), and Habis, Restock and the sound toggle as white outlines. A new order turns the sound toggle into the amber "Pesanan baru!" button. The menu and the queue below stay light, so they scan fast all day.
- Selected category and queue-filter pills are indigo. Menu tiles use the mono letter tile, mono prices and the mono HABIS tag of the customer menu card. Queue numbers, counts, cart prices and the S-06 times are mono, medium weight.
- The queue column is always visible; the barista never opens a different screen to see waiting orders.
- Orders are ordered oldest first; the oldest unfinished order is visually emphasised.
- Primary action on each card is the next status step. Destructive or rare actions (void) sit behind the card's detail view (S-06).

### 6.3 Queue board (1920×1080)

Two columns: **Sedang disiapkan** (left) and **Siap diambil** (right, larger, brighter). Preparing shows up to 12 numbers (3 × 4, oldest first) and Ready up to 6 (2 × 3, newest first, so a number that just became ready is always visible); beyond that the last tile reads "+N lagi". Numbers have a 5-second highlight when they enter Ready. No personal data ever appears here.

### 6.4 Owner

Left navigation on the indigo motif field (R-05: white wordmark, Mist links, the current page a white pill with indigo text), starting with RINGKASAN › Dasbor (on phones, a bottom tab bar with one tab per section, as in Figma 18:502: Dasbor, Menu, Stok, Laporan, Lainnya; a section with several pages opens a list of them). Dasbor carries a red count badge of low ingredients (read as "n bahan menipis"), kept live by the owner stream (P2-07), content area with page title, filters row, then table or cards. On phones the top bar is indigo and the bottom tabs white. The content stays on the light ground; numbers in tables and stat cards are mono medium, and positive tags (Tersedia, Aktif, Aman) are green, not amber. Forms use a single column with inline validation.

## 7. Screen specifications

### Customer

**C-01 Menu.** Indigo header band (R-02) with the logo badge, the shop name, the table in mono, a "Pesanan saya" link (appears only if the browser holds recent orders) and the greeting "Mau pesan apa hari ini?". Category rail. Item cards: name, short description, price, "+" button. Sold-out cards show "Habis" and are disabled. Cart bar appears after the first item. *States:* loading skeleton; invalid QR (C-08); ordering off (C-08); empty category.

**C-02 Customization sheet.** Item name and price at the top; modifier groups in order; quantity stepper; sticky button "Tambah • Rp 25.000" with the live price. Required groups block the button and highlight the group with "Wajib pilih". Defaults are pre-selected.

**C-03 Cart.** Lines with name, chosen options (small text), quantity stepper, line price. Total. A short note "Harga sudah termasuk pajak" (when tax is on). Primary button "Bayar dengan QRIS". Empty state: "Keranjang masih kosong" with a button back to the menu.

**C-04 Recommendation sheet.** Appears once, after tapping Pay, before the payment is created. Title "Sering dipesan bersama". Up to 2 cards with name, price and "Tambah". Buttons: "Tambah" per card; "Lanjut bayar" as the primary action; there is no way to get stuck. If nothing to suggest, skip the sheet. Never show it more than once per checkout. Confidence percentages are **not** shown to customers. The line "Pelanggan lain sering menambahkan ini…" shows only for suggestions from rules, not for the promoted fallback. "Tambah" turns the card into "Ditambahkan" and the button into "Lanjut bayar • {total}"; an item whose required option has no default opens C-02 first. Closing the sheet also goes on to payment.

**C-05 Payment.** Large QR on a white card (dark on white, for scanning), amount in mono display style ("Rp 40.000"), countdown ("Bayar dalam 09:41", only the time in mono), short instruction ("Buka aplikasi bank atau e-wallet, scan, lalu bayar"). Nothing to tap while waiting except "Kembali ke keranjang" (cancels the pending charge only if unpaid). On success the screen transitions to C-06 automatically. *Mock provider only:* a clearly marked "Simulasi bayar" button appears in development builds.

**C-06 Status.** The order number in Display style ("#014", mono, medium weight) is the only headline, on an indigo motif field with "Nomor pesananmu" below it; the heading element holds both. A three-step tracker: Diterima → Disiapkan → Siap diambil. Text under it: "Pesananmu sedang disiapkan". Items summary and a link to the receipt. At Ready: the number and the line under it turn amber (`signal`) in place, the number is stamped once (scale and fade, 400 ms, reduced motion skips it), the tracker turns to the Ready colour, the line becomes "Pesanan siap diambil!", the phone vibrates and plays a short sound (only after the first user interaction, as browsers require). A small note: "Layar ini otomatis diperbarui".

**C-07 Receipt.** Shop name, date and time, order number, items with options, subtotal, service charge (if any), total, tax included (if any), payment method, "Terima kasih". Print-friendly CSS.

**C-08 Edge states.** The logo band, then one layout (icon, title, one sentence, one button) with these variants:

| Variant | Title | Action |
|---|---|---|
| QR invalid or rotated | "Kode QR sudah tidak berlaku" | "Silakan scan kode di kasir" |
| Ordering off | "Pemesanan sedang ditutup" | Door-closed icon (Figma 13:1102) and "Kamu tetap bisa pesan langsung di kasir"; no opening hours (DQ5). Shown on the menu and the cart, and in place of the cart when "Bayar" is refused because ordering was switched off meanwhile (P3-07). Staff see a muted "Pesanan QR ditutup" badge in the S-02 and S-10 header while it is off. |
| Item sold out at checkout | "Maaf, ada menu yang habis" | Lists items; button "Perbarui keranjang" |
| Price changed | "Harga diperbarui" | Shows new total; button "Lanjut" |
| Payment expired | "Waktu pembayaran habis" | "Pesan lagi" |
| Order link unknown | "Pesanan tidak ditemukan" | none |
| Server error | "Ada gangguan, coba lagi" | "Coba lagi" |

### Counter

**S-01 Staff select and PIN.** Grid of name tiles (large, white on the indigo motif field), then a PIN pad (mono digits; on this step only the name side stays indigo). Lock overlay re-uses the pad and also shows the count of waiting orders and a muted chime indicator. Errors: "PIN salah. Sisa percobaan: 3" and "Akun terkunci 5 menit".

**S-02 Counter.** See §6.2. Interactions: tap item to add (or open S-03 if it has modifiers); cart shows lines and total; "Bayar" opens S-04. Queue cards: new orders pulse once and chime; "Mulai" and "Siap" and "Diambil" are the primary actions; tapping the card body opens S-06. The header shows "Habis" (S-08) for now: "Restock" arrives with S-09 (Phase 2) and "Pesanan hari ini" with the recent-orders filter of `GET /api/counter/orders`. When an S-04 charge expires, "Buat QR baru" charges the same cart again. Under the cart lines, the top suggestion for the cart (Figma 14:4): "Tawarkan {name} · {price}", "Sering dibeli bersama {items}" (or "Menu rekomendasi" for the promoted fallback) and "Tambah"; there is no dismiss button, and "Bayar" logs a suggestion that was not added as rejected.

**S-03 POS customization.** Same content as C-02 in a centred dialog with larger targets.

**S-04 Charge.** Dialog: large QR on a white card on the indigo motif half (as on C-05), mono amount, countdown (only the time in mono), "Batalkan" (secondary) and "Pelanggan bayar lewat QR kios" (opens S-05). On success: big queue number "#014" for 3 seconds with the text "Sebutkan nomor ini ke pelanggan"; the number is mono and amber on an indigo band, stamped once (the order's own moment, as on C-06 at Ready).

**S-05 Manual payment.** Fields: reference (required), note (optional). Short helper "Cek mutasi di aplikasi bank atau e-wallet sebelum konfirmasi". Primary "Konfirmasi dibayar". Triggers S-07 when required.

**S-06 Order detail.** Items and options, totals, payment info, timestamps, status buttons, "Lihat struk", "Batalkan pesanan" (void; opens reason field then S-07). Destructive button is visually separate and never the largest. P3-01 (Figma 16:2468, 16:2637, 16:2792): the void row ("Batalkan pesanan", outlined red, with "Butuh PIN pemilik dan alasan") is at the bottom, for the owner and staff only, while the order is Baru, Disiapkan or Siap. It opens "Batalkan pesanan #012": an amber note on the stock ("Bahan dikembalikan ke stok" before preparation, "Bahan dicatat terbuang" after), a blue note "Refund Rp … dicatat", "Alasan (wajib)" (list) and "Catatan" (required for "Lainnya"), then "Lanjut ke PIN pemilik" (red) opens S-07 with "Batalkan pesanan #012 · refund Rp …". A voided order's S-06 shows who voided it, when, and why.

**S-07 Owner PIN.** Compact PIN dialog: "Masukkan PIN pemilik untuk melanjutkan". Shows what will happen ("Batalkan pesanan #014").

**S-08 Sold-out panel.** Searchable list of menu items with a switch each; items that are sold out because of low stock show a lock icon and "Stok habis (otomatis)" with the short ingredients. The switch only sets the manual mark: it cannot make a stock sold-out item available (a restock does), so it is disabled unless a manual mark is left to clear (P2-03).

**S-09 Quick restock.** "Restock" in the Counter header (staff and owner; hidden for baristas) opens a drawer: ingredient picker ("Susu UHT (ml)"), quantity, total price, optional supplier. An info box previews the new weighted-average cost, the previous one and the stock it leaves before saving; after saving, a confirmation shows the stored average and the Counter menu refetches (a restock can end an automatic sold-out).

**S-10 Kitchen display.** Only the queue column of S-02 at larger type, no menu or cart. P3-06 (Figma 16:3205): the indigo Counter header with the wordmark, "Dapur", "{name} · {role}", "Kembali ke kasir" (staff and owner only), "Suara aktif" and "Keluar". Three columns, oldest first, each headed with its count: "Baru", "Disiapkan", "Siap diambil" ("Tidak ada pesanan." when empty), with the S-02 order cards (amber signal border and chime for a new order, "Paling lama", one step button: Mulai, Siap, Diambil). No order detail, menu, cart, Habis or Restock, and no idle lock. A barista always lands here; staff and the owner open it from the S-02 user menu ("Tampilan dapur").

### Queue board

**T-01.** As in §6.3, on the board ground with the board-scale motif (R-04). Numbers in mono bold; a number entering Ready turns its tile amber with an indigo number for 5 s and is stamped once. If there are no orders: "Belum ada pesanan" on a calm screen (no motif) under the full logo lock-up at board scale. If the connection drops: a small "Menyambung ulang…" indicator in the corner, numbers stay visible.

### Owner

| ID | Layout highlights |
|---|---|
| O-01 | Centred white card on the indigo motif field (R-05): email, password, "Masuk". Rate-limit message on repeated failures. |
| O-02 | Row of 4 stat cards (penjualan hari ini, jumlah pesanan, jam tersibuk, menu terlaris), a sales-by-hour bar chart, a low-stock list, recommendation acceptance card. Charts use the colour tokens and have text alternatives. P2-07 builds the page at `/owner/dashboard` with the "Stok menipis" card only (Figma 18:502): each active ingredient at or below its minimum with "stock · min" ("stock · cek stok fisik" when Minus) and its O-05 chip, Minus first, then Habis, then Menipis; "Semua bahan masih di atas batas minimum." when there are none; "Catat restock" opens O-07. It updates without a reload when a sale makes an ingredient low. P3-03 adds the rest (Figma 18:124; phone 18:502) and makes O-02 the owner's landing page (login and `/owner`). "Periode" select: Hari ini (default), 7 hari terakhir, 30 hari terakhir. A "Data contoh dari seed" tag under the header when the period holds seeded or imported orders. Four stat cards, two by two on a phone: "Penjualan {periode}" (revenue; "n pesanan · rata-rata Rp X"; "Rp 1,85 jt" on a phone), "Pesan sendiri lewat QR" (percent; "a dari n pesanan · target 60%"), "Jam tersibuk" (the busiest 3 consecutive hours, "18.00–21.00"; "n pesanan (x%)") and "Menu terlaris" ("n terjual {periode}"); without orders each shows "—" and "Belum ada pesanan". "Pesanan per jam": `brand` bars 07–22 (wider when orders fall outside), gridlines in `line`, the busy hours in one `select` band labelled "Jam sibuk" with their values; the numbers are also in a visually hidden table. "Rekomendasi diterima": percent, "a dari n tawaran · +Rp X omzet". An `info-soft` notice "n konfirmasi pembayaran manual {periode}" / "Dicek terhadap mutasi QR kios." when there are any, with "Lihat di Log audit" (O-15 filtered to `payment.manual_confirm`). Numbers refresh every minute and when the tab comes back. |
| O-03 | Table: name, category, price, status, promoted switch, sold-out switch. "Tambah menu" opens a form; edit opens a side panel with the recipe tab (O-06) in Phase 2. Since P2-06 an HPP column sits between price and status: the current HPP (same rounding as O-06), with "belum lengkap" under it while a recipe ingredient has no cost, and "—" without a recipe; since P2-03 the status shows "Stok habis" with the short ingredients when stock cannot cover one serving; items and categories are switched off ("Nonaktif"), never deleted; a "Kategori" panel adds, renames and switches off categories; no item images. |
| O-04 | `/owner/modifiers` "Pilihan menu" (P2-02): group cards on the left (rule "Wajib · pilih 1" / "Opsional · maks 2", "dipakai di N menu", a "Tidak mengubah stok" tag when no option has deltas); the chosen group on the right with name, "Aktif" switch, "Minimal pilih" / "Maksimal pilih", an options table (Opsi / Tambahan harga / Pengaruh ke stok (per porsi) / Aktif), "Tambah opsi" opening a side panel with ingredient delta rows (minus = uses less), and read-only "Dipakai di menu" chips. Groups and options are switched off, never deleted. |
| O-05 | Table: ingredient, kind (Bahan baku, Jual jadi), unit, stock, minimum, average cost ("—" when none), one status chip. The chip shows the first that applies: Minus (stock < 0, row tinted `danger-soft`), Habis (= 0), Menipis (≤ minimum), Biaya belum ada (average cost 0), Aman. Summary chips above the table count active ingredients by stock state only (n aman, menipis, habis, minus). "Tambah bahan" opens a side panel that also edits; opening stock (quantity and total price, both or neither) is asked only on create and previews the average cost; the unit locks once the ingredient has stock history or a recipe. Ingredients are switched off (greyed, "Nonaktif"), never deleted. A "Pemasok" panel adds, renames, notes and switches off suppliers (like the O-03 "Kategori" panel). P2-01 hides "Catat restock" until O-07 exists (P2-05). |
| O-06 | The O-03 edit panel, titled with the item name, gets tabs Detail / Resep / Pilihan (P2-02). Resep: cards Harga jual / HPP / Margin (green, red when negative), a table Bahan / Jumlah / Biaya/unit / Biaya with a delete button per line, "Tambah bahan", a blue row and notice for an ingredient with no cost yet (counted as 0), and "Simpan resep". HPP and margin are computed live from the current average costs (`src/lib/money.ts`). Pilihan: tick and order the groups the item offers; "Simpan pilihan". A new item gets these tabs after it is saved. |
| O-07 | Multi-row entry (up to 20): ingredient, quantity, total price, supplier, date (default today, never later); shows the new average cost per row before saving with "naik dari …", "turun dari …", "tetap" (equal as shown) or "biaya pertama"; a later row of the same ingredient starts from the earlier one. "Total pembelian" and "Simpan n restock" below. Errors list "Baris n: …" above the table. |
| O-08 | One row per ingredient with system quantity, counted quantity input, difference, reason selector (required when different). Owner PIN on save. P3-02 (Figma 20:1304) at `/owner/stock-count`, nav STOK › Stock opname: "terakhir <date>" under the title, a blue "Masukkan jumlah fisik di rak" notice, then Bahan / Stok sistem / Stok fisik / Selisih / Alasan for every active ingredient. Inputs start blank; a blank row is not counted and keeps its stock. A difference is red for a loss, blue for a gain; its row needs a reason (Terbuang, Tumpah, Salah hitung, Dipakai staf, Lainnya) and is tinted `danger-soft` with "Wajib diisi karena ada selisih" until it has one. Below: "n dari m selisih sudah diberi alasan" (red while incomplete) and "Simpan & masukkan PIN", disabled until at least one row is counted and every difference explained. If stock moved while counting, the save is refused ("Stok sistem berubah …"), the system numbers reload and the typed counts stay. Below 768 px each ingredient is a card: name and system stock, the count, then the difference and reason. |
| O-09 | Figma 20:1649 (P2-06). Header: "Periode" month select (current business month back to the first sale, at most 24) and "Unduh CSV". Three cards: Rata-rata margin ("n menu dengan resep"), Margin rendah ("di bawah batas n%", the O-14 threshold), Resep belum lengkap ("HPP belum akurat"). Table of active items: Menu / Harga / HPP / Margin / Margin % / Catatan, lowest margin first and items without a recipe last. A row below the threshold is tinted `danger-soft` with its margin % in red and a solid red "Margin rendah" chip; a blue "Resep belum lengkap" chip while an ingredient has no cost; a grey "Resep belum ada" chip and "—" without a recipe. Below it, "Penjualan per periode · <bulan>": Menu / Terjual / Pendapatan / HPP / Margin / Margin % from the HPP stored at payment, most sold first, with a Total row; portions without a stored HPP are noted under the name and leave that margin "—". |
| O-10 | Table and a simple trend per ingredient; highlights the largest variances. P3-02 (Figma 20:2085) at `/owner/reports/variance`, nav LAPORAN › Selisih stok, over the 4 latest counts: Bahan / Opname terakhir / % / Rata-rata n opname / Tren selisih (one bar per count, as tall as its share of the row's largest percentage; a flat line for none or not counted) / Alasan terbanyak. Largest loss first. The ingredient with the largest average loss gets an amber notice ("<bahan> paling banyak selisih", its average and most common reason) and an amber row. Figma's "Minggu ini" and "4 minggu" read "Opname terakhir" and "n opname", since counts need not be weekly; Figma's advice line is left out. No counts yet: "Belum ada stock opname" and "Mulai stock opname". |
| O-11 | Controls for weights and thresholds; promoted items list; performance table (shown, accepted, acceptance %); "Hitung ulang sekarang". As built (P3-04, Figma 22:1500), `/owner/recommendations` under LAPORAN › Rekomendasi: a banner on the latest run (green "Perhitungan terakhir … · n pesanan (seed) · n aturan aktif · batas min. n pesanan terpenuhi"; amber when skipped for too little data, red when failed, both saying the previous rules stay); "Pengaturan" with the six Figma fields plus "Min. pesanan", one "Simpan" (only changed values are sent; numbers with a comma, checked with the server's rules) and a note that weights apply at once and thresholds at the next run; "Menu yang dipromosikan": every active item with the O-03 promote switch, promoted first, "margin x%" when the recipe is complete; "Aturan teratas": the 10 strongest active rules (support 3 decimals, confidence and lift 2) with "Data contoh dari seed" when their run used seeded orders; "Performa 7 hari" / "30 hari" with a Periode select. "Hitung ulang sekarang" waits for the job and reports the outcome. On a phone the two tables come first and scroll sideways. |
| O-12 | Searchable order list; detail with receipt; refund requests with "Tandai sudah dikembalikan". P3-01 (Figma 22:1930) at `/owner/orders`, nav OPERASIONAL › Pesanan & refund: "Hari bisnis" (today by default) and "Cari" ("Nomor atau ref transaksi"), tabs "Pesanan n" and "Refund" with a red count of open requests. Pesanan: No., Waktu, Saluran, Total, Status (with the refund state); a row opens the order card (S-06 contents, void details, refunds, "Lihat struk"). Refund: open requests from any day, then the latest processed; a row opens the refund card: Jumlah, Alasan, Dibatalkan oleh ("Dimas · disetujui Bagas (PIN)", or the system for a late payment), Waktu, Ref gateway, Stok, the three steps, "Ref refund gateway (wajib)" and "Tandai sudah dikembalikan", which asks for the owner's PIN. The card sits beside the table from 1280 px, below it on narrower screens. |
| O-13 | User table (name, role, active); reset PIN; devices list with revoke and "Daftarkan perangkat ini". Phase 1 (P1-13): new users are staff or barista (the one owner comes from the seed); PINs are typed twice; the device list is read-only apart from "Daftarkan perangkat ini". P3-05 (Figma 22:2347): "Nonaktifkan" per staff or barista, asked once more ("{name} tidak bisa masuk lagi…"), and "Aktifkan" for a switched-off one without asking; the owner row has neither. A switched-off user shows "Nonaktif" and no "Reset PIN". "Cabut" per device that is not revoked, asked once more; a revoked one shows "Dicabut". The confirmations use the O-16 dialog (danger-soft warning icon, "Batal" and a destructive button). |
| O-14 | Grouped form: Toko, Pajak dan biaya, Pembayaran, Pesanan, Rekomendasi. One "Simpan perubahan" saves only what changed. Phase 1 (P1-13): the time zone is fixed and "Terima tunai" is shown off and disabled (D11); the recommendation weights and thresholds are edited on O-11 (P3-04), reached from "Atur bobot dan ambang rekomendasi" under "Batas margin rendah" (P3-05). |
| O-15 | Filterable table (date, actor, action); expandable metadata. P3-05 (Figma 28:2367): "Tanggal" (a business day, default today, none later), "Pelaku" (Semua pengguna, each user, Sistem) and "Aksi" (Semua aksi, each action code). Columns Waktu, Pelaku ("Dimas · disetujui Bagas" when another person's owner PIN allowed it; "Sistem" without an actor), Perangkat ("—" without one), Aksi (the code, monospace), Objek ("Pesanan #012", a name or label, a setting key, else the entity type), Alasan / catatan. The chevron opens the row (`select`) with the metadata as indented JSON. "Menampilkan n dari m catatan" and "Muat lagi" (50 more). On a phone the table scrolls sideways inside its card. `/owner/audit?action=…` preselects an action. |
| O-16 | List of QR tokens with label, status, preview and download; rotate requires confirmation. P3-05 (Figma 28:2758, confirm 28:3104): a grid of cards, active first then by label (Meja 2 before Meja 10). Each: the code drawn in `brand` (`ink-muted` when off), label, "Aktif"/"Nonaktif", a pencil button "Ubah" (label and an "Aktif" switch), the URL in monospace, "Dibuat {date}" or "Token diganti {date}", "Unduh PNG" (secondary) and "Ganti token" (ghost). "Ganti token {label}?" explains that printed copies stop working at once. "Tambah kode QR" asks for the label. An `info-soft` note "Cetak minimal 5 × 5 cm" under the grid. |

## 8. Interaction, motion and sound

| Topic | Spec |
|---|---|
| Transitions | 150–200 ms ease-out for sheets and dialogs; none for list updates on the Counter (avoid distraction) |
| Reduced motion | Respect `prefers-reduced-motion`: replace slide/pulse with a fade or static highlight |
| New order on Counter | Card highlight for 5 s plus a short, soft chime (user can mute in the header; mute state persists locally) |
| Ready on customer phone | Short vibration (`navigator.vibrate`, where supported) and a short sound; both after the first user interaction on the page; a visual state change is always present because sound and vibration are not guaranteed on iOS |
| Loading | Skeletons for lists; button spinners keep the label; no full-screen blocking spinners |
| Optimistic updates | Counter status buttons update immediately and roll back with a toast on failure |
| Press feedback | 100 ms scale or tint on touch |
| Confirmation | Only destructive actions get a confirmation step; routine status changes do not |

## 9. Content and microcopy (Indonesian)

Tone: friendly, short, polite but not stiff. Use "kamu" for customers, "Anda" in the owner area. Keys below belong in `src/i18n/id.json`.

| Key | Text |
|---|---|
| `menu.title` | Menu |
| `menu.soldOut` | Habis |
| `menu.recommended` | Rekomendasi |
| `menu.myOrders` | Pesanan saya |
| `menu.greeting` | Mau pesan apa hari ini? |
| `menu.addItem` | Tambah {name} |
| `menu.categoriesLabel` | Kategori menu |
| `menu.emptyCategory` | Belum ada menu di kategori ini |
| `menu.orderedAt` | Dipesan {time} |
| `menu.statusLink` | Lihat status |
| `menu.required` | Wajib pilih |
| `menu.chooseUpTo` | Pilih maks. {n} |
| `menu.addToCart` | Tambah • {price} |
| `menu.added` | {name} masuk keranjang |
| `cart.title` | Keranjang |
| `cart.empty` | Keranjang masih kosong |
| `cart.taxIncluded` | Harga sudah termasuk pajak |
| `cart.payQris` | Bayar dengan QRIS |
| `cart.itemCount` | {n} item |
| `cart.view` | Lihat keranjang |
| `cart.remove` | Hapus {name} |
| `cart.subtotal` | Subtotal |
| `cart.serviceCharge` | Biaya layanan |
| `cart.tax` | Pajak |
| `cart.total` | Total |
| `cart.backToMenu` | Kembali ke menu |
| `cart.soldOutNote` | Hapus menu yang habis untuk lanjut |
| `cart.full` | Keranjang sudah penuh, maksimal 30 menu |
| `checkout.updateCart` | Perbarui keranjang |
| `checkout.soldOutText` | Menu ini sudah habis dan akan dihapus dari keranjang: |
| `checkout.notEnoughTitle` | Stok tidak cukup |
| `checkout.notEnoughText` | Stok tidak cukup untuk jumlah ini. Kurangi jumlahnya di keranjang: |
| `checkout.changeQuantity` | Ubah jumlah |
| `checkout.priceChangedText` | Total pesananmu sekarang {total} |
| `reco.title` | Sering dipesan bersama |
| `reco.add` | Tambah |
| `reco.continue` | Lanjut bayar |
| `reco.continueTotal` | Lanjut bayar • {total} |
| `reco.description` | Pelanggan lain sering menambahkan ini dengan pesanan seperti punyamu. |
| `reco.added` | Ditambahkan |
| `reco.totalNow` | Total sekarang |
| `pay.instruction` | Buka aplikasi bank atau e-wallet, scan, lalu bayar |
| `pay.countdown` | Bayar dalam {time} |
| `pay.expired` | Waktu pembayaran habis |
| `pay.title` | Pembayaran |
| `pay.qrLabel` | Kode QRIS |
| `pay.backToCart` | Kembali ke keranjang |
| `pay.mockPay` | Simulasi bayar |
| `pay.mockNote` | Hanya untuk pengujian, tidak ada uang yang dibayar |
| `pay.expiredText` | Pesanan ini dibatalkan karena belum dibayar |
| `pay.orderAgain` | Pesan lagi |
| `status.received` | Diterima |
| `status.preparing` | Disiapkan |
| `status.ready` | Siap diambil |
| `status.readyTitle` | Pesanan siap diambil! |
| `status.preparingText` | Pesananmu sedang disiapkan |
| `status.autoUpdate` | Layar ini otomatis diperbarui |
| `status.numberLabel` | Nomor pesananmu |
| `status.trackerLabel` | Status pesanan |
| `status.readyText` | Ambil pesananmu di kasir |
| `status.completedText` | Pesanan sudah diambil. Terima kasih! |
| `status.voidedText` | Pesanan ini dibatalkan oleh kasir |
| `status.itemsTitle` | Pesananmu |
| `status.receiptLink` | Lihat struk |
| `receipt.orderNumber` | No. pesanan |
| `receipt.paymentMethod` | Metode bayar |
| `receipt.method.qris` | QRIS |
| `receipt.method.manual` | QRIS (dikonfirmasi kasir) |
| `receipt.method.cash` | Tunai |
| `receipt.taxIncluded` | Termasuk pajak {amount} |
| `receipt.thanks` | Terima kasih |
| `receipt.print` | Cetak |
| `receipt.backToStatus` | Kembali ke status |
| `error.qrInvalid` | Kode QR sudah tidak berlaku. Silakan scan kode di kasir. |
| `error.itemSoldOut` | Maaf, ada menu yang habis |
| `error.notEnoughStock` | Stok tidak cukup untuk jumlah ini: {items}. Kurangi jumlahnya. |
| `error.priceChanged` | Harga diperbarui |
| `error.generic` | Ada gangguan, coba lagi |
| `error.validation` | Data yang dikirim tidak valid |
| `edge.qrInvalid.title` | Kode QR sudah tidak berlaku |
| `edge.qrInvalid.text` | Silakan scan kode di kasir |
| `edge.closed.title` | Pemesanan sedang ditutup |
| `edge.closed.text` | Kamu tetap bisa pesan langsung di kasir |
| `edge.orderNotFound.title` | Pesanan tidak ditemukan |
| `edge.orderNotFound.text` | Cek lagi tautannya atau tanya kasir |
| `error.orderingClosed` | Pemesanan sedang ditutup. Kamu tetap bisa pesan langsung di kasir. |
| `error.openOrderLimit` | Kamu masih punya {n} pesanan yang belum dibayar. Bayar atau tunggu sampai kedaluwarsa dulu. |
| `error.orderStatusChanged` | Status pesanan sudah berubah. Daftar diperbarui. |
| `error.refundStatusChanged` | Refund ini sudah ditandai selesai. Daftar diperbarui. |
| `error.stockChanged` | Stok sistem berubah selama Anda menghitung (ada penjualan atau restock). Angka sistem sudah diperbarui; periksa selisihnya lalu simpan lagi. |
| `error.countReasonRequired` | Setiap selisih wajib diberi alasan. |
| `error.nameTaken` | Nama ini sudah dipakai. Pilih nama lain. |
| `error.ownerAccount` | Akun pemilik tidak bisa dinonaktifkan. |
| `error.unitLocked` | Satuan tidak bisa diubah: bahan ini sudah punya riwayat stok atau dipakai di resep. |
| `error.priceNegative` | Harga jadi minus untuk: {items}. Naikkan harga menu atau kurangi potongan opsi. |
| `error.inactiveChoice` | Ada bahan atau pemasok yang sudah nonaktif. Pilih lagi dari daftar. |
| `error.futureDate` | Tanggal beli tidak boleh setelah hari ini. |
| `error.tooManyDefaults` | Opsi default lebih banyak dari batas maksimal pilih grup ini. |
| `error.tooFewOptions` | Grup wajib ini butuh opsi aktif sebanyak minimal pilih, karena sudah dipakai di menu. |
| `auth.loginFailed` | Email atau kata sandi salah |
| `auth.signInRequired` | Silakan masuk terlebih dahulu |
| `auth.forbidden` | Anda tidak punya akses untuk tindakan ini |
| `auth.deviceNotRegistered` | Perangkat ini belum terdaftar. Minta pemilik untuk mendaftarkannya. |
| `auth.elevationRequired` | Perlu konfirmasi PIN pemilik |
| `auth.rateLimited` | Terlalu banyak percobaan. Coba lagi nanti. |
| `counter.start` | Mulai |
| `counter.ready` | Siap |
| `counter.collected` | Diambil |
| `counter.pinWrong` | PIN salah. Sisa percobaan: {n} |
| `counter.locked` | Akun terkunci {minutes} menit |
| `counter.ownerPin` | Masukkan PIN pemilik untuk melanjutkan |
| `counter.voidAction` | Batalkan pesanan |
| `counter.chooseName` | Siapa yang bertugas sekarang? |
| `counter.deviceLine` | {device} · perangkat terdaftar |
| `counter.roleOwner` | Pemilik |
| `counter.roleStaff` | Staf |
| `counter.roleBarista` | Barista |
| `counter.enterPin` | Masukkan PIN |
| `counter.pinHint` | 4–6 digit |
| `counter.notMe` | Bukan kamu? Ganti staf |
| `counter.lockedUntil` | Terlalu banyak PIN salah. Coba lagi pukul {time}, atau minta pemilik mereset PIN kamu. |
| `counter.otherStaff` | Pilih staf lain |
| `counter.devRegister` | Daftarkan perangkat ini (mode pengembangan) |
| `counter.staffMenu` | Menu staf |
| `counter.lockIn` | Terkunci otomatis dalam {time} |
| `counter.lockNow` | Kunci layar |
| `counter.switchUser` | Ganti pengguna |
| `counter.soundOn` | Suara aktif |
| `counter.soundOff` | Suara mati |
| `counter.kitchenView` | Tampilan dapur |
| `counter.kitchenTitle` | Dapur |
| `counter.kitchenUser` | {name} · {role} |
| `counter.kitchenPaid` | Baru |
| `counter.kitchenPreparing` | Disiapkan |
| `counter.kitchenReady` | Siap diambil |
| `counter.kitchenEmpty` | Tidak ada pesanan. |
| `counter.backToCounter` | Kembali ke kasir |
| `counter.signOut` | Keluar |
| `counter.qrClosed` | Pesanan QR ditutup |
| `counter.newOrderBadge` | Pesanan baru! |
| `counter.newOrderTitle` | Pesanan baru {number} |
| `counter.newOrderMeta` | {n} item · dibayar {time} |
| `counter.view` | Lihat |
| `counter.posTitle` | Pesanan di kasir |
| `counter.queue` | Antrean |
| `counter.queueMeta` | {n} aktif · terlama di atas |
| `counter.filterLabel` | Saring antrean |
| `counter.filterAll` | Semua |
| `counter.filterPaid` | Baru |
| `counter.filterPreparing` | Diproses |
| `counter.filterReady` | Siap |
| `counter.orderLabel` | Pesanan {number} |
| `counter.age` | {n} mnt |
| `counter.ageJustNow` | baru saja |
| `counter.oldest` | Paling lama |
| `counter.emptyQueue` | Belum ada pesanan. Pesanan yang sudah dibayar muncul di sini. |
| `counter.emptyFilter` | Tidak ada pesanan dengan status ini. |
| `counter.lockedTitle` | Layar terkunci |
| `counter.lockedWho` | {name} · tidak aktif 3 menit |
| `counter.waitingSoundOn` | {n} pesanan baru menunggu · suara tetap aktif |
| `counter.waitingSoundOff` | {n} pesanan baru menunggu · suara mati |
| `counter.soldOutButton` | Habis |
| `counter.categoriesLabel` | Kategori menu |
| `counter.categoryAll` | Semua |
| `counter.hasOptions` | Pilihan |
| `counter.clearCart` | Kosongkan |
| `counter.cartEmpty` | Ketuk menu untuk mulai pesanan. |
| `counter.removeLine` | Hapus {name} |
| `counter.charge` | Bayar • {price} |
| `counter.recoOffer` | Tawarkan {name} · {price} |
| `counter.recoBecause` | Sering dibeli bersama {items} |
| `counter.recoPromoted` | Menu rekomendasi |
| `counter.chargeSoldOut` | Habis: {items}. Hapus dari pesanan dulu. |
| `counter.optional` | Opsional · maks {n} |
| `counter.addToOrder` | Tambah ke pesanan • {price} |
| `counter.chargeTitle` | Minta pelanggan scan QR ini |
| `counter.total` | Total |
| `counter.validFor` | Berlaku {time} |
| `counter.waitingPayment` | Menunggu pembayaran… otomatis lanjut |
| `counter.showCustomer` | Arahkan layar ke pelanggan |
| `counter.paidStaticQr` | Pelanggan bayar lewat QR kios |
| `counter.cancelCharge` | Batalkan |
| `counter.chargeExpired` | Waktu pembayaran habis. QR ini tidak berlaku lagi. |
| `counter.newCharge` | Buat QR baru |
| `counter.paidTitle` | Pembayaran berhasil |
| `counter.tellNumber` | Sebutkan nomor ini ke pelanggan |
| `counter.paidAutoClose` | Masuk antrean · menutup otomatis dalam {n} detik |
| `counter.done` | Selesai |
| `counter.manualTitle` | Konfirmasi pembayaran manual |
| `counter.manualCheckTitle` | Cek mutasi dulu |
| `counter.manualCheckBody` | Buka aplikasi bank atau e-wallet toko dan pastikan {amount} sudah masuk sebelum konfirmasi. |
| `counter.manualReference` | Referensi pembayaran (wajib) |
| `counter.manualReferenceHint` | 4 digit terakhir ID transaksi di aplikasi bank/e-wallet |
| `counter.manualReferenceMissing` | Isi referensi pembayaran dulu |
| `counter.manualNote` | Catatan (opsional) |
| `counter.manualNotePlaceholder` | Contoh: dibayar lewat QR kios |
| `counter.manualConfirm` | Konfirmasi dibayar |
| `counter.manualFooterPin` | Butuh PIN pemilik · tercatat di log audit dengan nama kamu |
| `counter.manualFooter` | Tercatat di log audit dengan nama kamu |
| `counter.back` | Batal |
| `counter.ownerPinFor` | Konfirmasi pembayaran manual {amount} |
| `counter.detailChannel` | Saluran |
| `counter.channelSelf` | Pesan sendiri · {table} |
| `counter.channelSelfNoTable` | Pesan sendiri |
| `counter.channelCounter` | Kasir · {name} |
| `counter.detailPaid` | Dibayar |
| `counter.detailRef` | Ref transaksi |
| `counter.methodDynamic` | QRIS dinamis |
| `counter.methodStatic` | QRIS kios (manual) |
| `counter.methodCash` | Tunai |
| `counter.stepPaid` | Dibayar |
| `counter.stepPreparing` | Disiapkan |
| `counter.stepReady` | Siap |
| `counter.stepCollected` | Diambil |
| `counter.viewReceipt` | Lihat struk |
| `counter.void` | Batalkan pesanan |
| `counter.voidHint` | Butuh PIN pemilik dan alasan |
| `counter.voidTitle` | Batalkan pesanan {number} |
| `counter.voidReturnTitle` | Bahan dikembalikan ke stok |
| `counter.voidReturnBody` | Pesanan belum mulai disiapkan. Kalau sudah dibuat, bahan dicatat sebagai terbuang. |
| `counter.voidWasteTitle` | Bahan dicatat terbuang |
| `counter.voidWasteBody` | Pesanan sudah mulai disiapkan, jadi bahannya tidak kembali ke stok. |
| `counter.voidRefundTitle` | Refund {amount} dicatat |
| `counter.voidRefundBody` | Uang dikembalikan manual oleh pemilik lewat dashboard gateway, lalu ditandai selesai di Pesanan & refund. |
| `counter.voidReason` | Alasan (wajib) |
| `counter.voidReasonChangedMind` | Pelanggan berubah pikiran |
| `counter.voidReasonWrongOrder` | Pesanan salah input |
| `counter.voidReasonCannotMake` | Menu tidak bisa dibuat |
| `counter.voidReasonDoublePayment` | Pembayaran ganda |
| `counter.voidReasonOther` | Lainnya |
| `counter.voidNote` | Catatan (opsional) |
| `counter.voidNoteRequired` | Catatan (wajib untuk Lainnya) |
| `counter.voidNotePlaceholder` | Contoh: minta batal sebelum dibuat |
| `counter.voidContinue` | Lanjut ke PIN pemilik |
| `counter.voidBack` | Kembali |
| `counter.voidPinFor` | Batalkan pesanan {number} |
| `counter.voidPinForRefund` | Batalkan pesanan {number} · refund {amount} |
| `counter.voidedBy` | Dibatalkan oleh {name}, {time} |
| `counter.openDetail` | Detail pesanan {number} |
| `counter.availabilityTitle` | Ketersediaan menu |
| `counter.availabilityHelp` | Tandai habis kalau stok fisik habis atau mesin bermasalah. Menu habis langsung tampil abu-abu dengan label "Habis" di HP pelanggan dan tidak bisa dipesan. |
| `counter.searchLabel` | Cari menu |
| `counter.searchPlaceholder` | Ketik nama menu… |
| `counter.searchEmpty` | Tidak ada menu yang cocok. |
| `counter.restockButton` | Restock |
| `counter.restockTitle` | Catat restock |
| `counter.restockHelp` | Catat bahan yang baru diterima. Stok dan biaya rata-rata langsung diperbarui. |
| `counter.restockIngredient` | Bahan |
| `counter.restockPickIngredient` | Pilih bahan |
| `counter.restockQuantity` | Jumlah diterima |
| `counter.restockTotal` | Total harga dibayar |
| `counter.restockSupplier` | Pemasok (opsional) |
| `counter.restockNoSupplier` | Tanpa pemasok |
| `counter.restockPreviewTitle` | Biaya rata-rata baru |
| `counter.restockPreviewDetail` | Sebelumnya {cost} / {unit} · stok jadi {qty} {unit} · HPP menu yang memakai bahan ini ikut diperbarui |
| `counter.restockPreviewFirst` | Biaya pertama untuk bahan ini · stok jadi {qty} {unit} · HPP menu yang memakai bahan ini ikut diperbarui |
| `counter.restockSave` | Simpan restock |
| `counter.restockSaved` | Restock {name} tersimpan. Biaya rata-rata sekarang {cost} / {unit}. |
| `counter.restockIngredientRequired` | Pilih bahan yang diterima. |
| `counter.restockEmpty` | Belum ada bahan aktif. Pemilik menambahkannya di Bahan & stok. |
| `counter.available` | Tersedia |
| `counter.markedSoldOutBy` | Ditandai habis oleh {name}, {time} |
| `counter.markedSoldOut` | Ditandai habis |
| `counter.stockOut` | Stok habis (otomatis) · {items} |
| `board.preparing` | Sedang disiapkan |
| `board.ready` | Siap diambil |
| `board.empty` | Belum ada pesanan |
| `board.title` | Antrean pesanan |
| `board.emptyHint` | Scan QR di meja untuk memesan dan bayar dari HP. |
| `board.footer` | Pesan dan bayar lewat QR di meja. Ambil di kasir saat nomormu muncul di 'Siap diambil'. |
| `board.reconnecting` | Menyambung ulang… |
| `board.more` | +{n} lagi |
| `owner.lowStock` | Stok menipis |
| `owner.navSectionSummary` | Ringkasan |
| `owner.navDashboard` | Dasbor |
| `owner.lowStockBadge` | {n} bahan menipis |
| `owner.lowStockLine` | {stock} · min {min} |
| `owner.lowStockCheck` | {stock} · cek stok fisik |
| `owner.lowStockNone` | Semua bahan masih di atas batas minimum. |
| `owner.lowStockRestock` | Catat restock |
| `owner.dashboardSubtitle` | {date} · data hari bisnis berjalan |
| `owner.dashboardPeriod` | Periode |
| `owner.periodToday` | Hari ini |
| `owner.period7d` | 7 hari terakhir |
| `owner.period30d` | 30 hari terakhir |
| `owner.periodInToday` | hari ini |
| `owner.periodIn7d` | 7 hari terakhir |
| `owner.periodIn30d` | 30 hari terakhir |
| `owner.seedData` | Data contoh dari seed |
| `owner.seedDataHelp` | Periode ini memuat pesanan contoh atau impor dari kasir lama. |
| `owner.statSales` | Penjualan {period} |
| `owner.statSalesLine` | {n} pesanan · rata-rata {average} |
| `owner.statSelfOrder` | Pesan sendiri lewat QR |
| `owner.statSelfOrderLine` | {a} dari {n} pesanan · target {target}% |
| `owner.statPeak` | Jam tersibuk |
| `owner.statPeakLine` | {n} pesanan ({percent}%) |
| `owner.statBestSeller` | Menu terlaris |
| `owner.statBestSellerLine` | {n} terjual {period} |
| `owner.statNoOrders` | Belum ada pesanan |
| `owner.chartTitle` | Pesanan per jam |
| `owner.chartSubtitle` | {period}, {from}–{to} |
| `owner.chartPeak` | Jam sibuk |
| `owner.chartHour` | Jam |
| `owner.chartOrders` | Pesanan |
| `owner.chartEmpty` | Belum ada pesanan dibayar pada periode ini. |
| `owner.recoTitle` | Rekomendasi diterima |
| `owner.recoLine` | {a} dari {n} tawaran · +{revenue} omzet |
| `owner.recoNone` | Belum ada rekomendasi yang ditampilkan pada periode ini. |
| `owner.manualTitle` | {n} konfirmasi pembayaran manual {period} |
| `owner.manualBody` | Dicek terhadap mutasi QR kios. |
| `owner.manualAuditLink` | Lihat di Log audit |
| `owner.recoSettingsLink` | Atur bobot dan ambang rekomendasi |
| `owner.navReco` | Rekomendasi |
| `owner.recoPageTitle` | Rekomendasi |
| `owner.recoPageSubtitle` | Saran menu tambahan dari pola pesanan (Apriori) + menu yang Anda promosikan |
| `owner.recoRecalculate` | Hitung ulang sekarang |
| `owner.recoRunLast` | Perhitungan terakhir {when} |
| `owner.recoRunBaskets` | {n} pesanan |
| `owner.recoRunBasketsSeed` | {n} pesanan (seed) |
| `owner.recoRunBasketsSomeSeed` | {n} pesanan ({seeded} dari seed) |
| `owner.recoRunRules` | {n} aturan aktif |
| `owner.recoRunMinMet` | batas min. {min} pesanan terpenuhi |
| `owner.recoRunSkipped` | Perhitungan terakhir {when}: data belum cukup ({n} dari min. {min} pesanan). Aturan sebelumnya tetap dipakai. |
| `owner.recoRunFailed` | Perhitungan terakhir {when} gagal. Aturan sebelumnya tetap dipakai. |
| `owner.recoRunRunning` | Perhitungan sedang berjalan sejak {when}. |
| `owner.recoRunNever` | Belum pernah dihitung. Tekan "Hitung ulang sekarang" untuk membuat aturan. |
| `owner.recoRunDone` | Perhitungan selesai: {rules} aturan dari {n} pesanan. |
| `owner.recoRunDoneSkipped` | Data belum cukup: {n} dari min. {min} pesanan. Aturan sebelumnya tetap dipakai. |
| `owner.recoRunDoneFailed` | Perhitungan gagal. Aturan sebelumnya tetap dipakai; detail ada di log server. |
| `owner.recoRunBusy` | Perhitungan lain sedang berjalan. Coba lagi sebentar lagi. |
| `owner.recoSettings` | Pengaturan |
| `owner.recoPromoteWeight` | Bobot promosi |
| `owner.recoPromoteWeightHelp` | Menaikkan menu yang dipromosikan |
| `owner.recoMarginWeight` | Bobot margin |
| `owner.recoMarginWeightHelp` | Menaikkan menu bermargin tinggi |
| `owner.recoMaxItems` | Maksimal saran |
| `owner.recoMaxItemsHelp` | Per checkout |
| `owner.recoMinSupport` | Min. support |
| `owner.recoMinSupportHelp` | Kombinasi muncul di ≥ {percent} pesanan |
| `owner.recoMinConfidence` | Min. confidence |
| `owner.recoMinLift` | Min. lift |
| `owner.recoMinOrders` | Min. pesanan |
| `owner.recoMinOrdersHelp` | Aturan baru dibuat setelah pesanan sebanyak ini |
| `owner.recoSettingsNote` | Bobot dan maksimal saran langsung berlaku. Batas minimum berlaku pada perhitungan berikutnya. |
| `owner.recoSettingsSaved` | Pengaturan rekomendasi disimpan. |
| `owner.recoNumberRange` | Masukkan angka {min}–{max}. |
| `owner.recoWholeNumber` | Masukkan bilangan bulat 0 atau lebih. |
| `owner.recoPromoted` | Menu yang dipromosikan |
| `owner.recoPromotedHelp` | Ditawarkan saat tidak ada aturan yang cocok, dan dinaikkan dengan bobot promosi. |
| `owner.recoPromotedMargin` | margin {percent} |
| `owner.recoRules` | Aturan teratas |
| `owner.recoRuleIf` | Jika di keranjang ada |
| `owner.recoRuleThen` | Sarankan |
| `owner.recoRuleSupport` | Support |
| `owner.recoRuleConfidence` | Confidence |
| `owner.recoRuleLift` | Lift |
| `owner.recoRulesNone` | Belum ada aturan aktif. |
| `owner.recoPerf7d` | Performa 7 hari |
| `owner.recoPerf30d` | Performa 30 hari |
| `owner.recoPerfItem` | Menu disarankan |
| `owner.recoPerfShown` | Ditampilkan |
| `owner.recoPerfAccepted` | Diterima |
| `owner.recoPerfRate` | Tingkat |
| `owner.recoPerfRevenue` | Omzet tambahan |
| `owner.noRecipe` | Resep belum ada |
| `owner.loginTitle` | Masuk sebagai pemilik |
| `owner.email` | Email |
| `owner.password` | Kata sandi |
| `owner.loginSubmit` | Masuk |
| `owner.loginStaffNote` | Staf masuk dengan PIN di tablet kasir |
| `owner.loginLimitedTitle` | Terlalu banyak percobaan |
| `owner.loginLimitedBody` | Untuk keamanan, coba lagi dalam 15 menit. Lupa kata sandi? Hubungi pengembang aplikasi. |
| `owner.navLabel` | Menu pemilik |
| `owner.navSectionMenu` | Menu |
| `owner.navSectionOperations` | Operasional |
| `owner.navMenu` | Menu |
| `owner.navUsers` | Pengguna & perangkat |
| `owner.navSettings` | Pengaturan |
| `owner.navAudit` | Log audit |
| `owner.navQr` | Kode QR |
| `owner.auditTitle` | Log audit |
| `owner.auditSubtitle` | Siapa melakukan apa, kapan, dan di perangkat mana. Catatan tidak bisa diubah atau dihapus. |
| `owner.auditDate` | Tanggal |
| `owner.auditActor` | Pelaku |
| `owner.auditAllActors` | Semua pengguna |
| `owner.auditSystem` | Sistem |
| `owner.auditAction` | Aksi |
| `owner.auditAllActions` | Semua aksi |
| `owner.auditColTime` | Waktu |
| `owner.auditColActor` | Pelaku |
| `owner.auditColDevice` | Perangkat |
| `owner.auditColAction` | Aksi |
| `owner.auditColObject` | Objek |
| `owner.auditColReason` | Alasan / catatan |
| `owner.auditApprovedBy` | {name} · disetujui {owner} |
| `owner.auditOrder` | Pesanan #{n} |
| `owner.auditMetadata` | Metadata |
| `owner.auditShowMetadata` | Metadata {action} pukul {time} |
| `owner.auditEmpty` | Belum ada catatan untuk pilihan ini. |
| `owner.auditCount` | Menampilkan {shown} dari {total} catatan |
| `owner.auditLoadMore` | Muat lagi |
| `owner.qrTitle` | Kode QR |
| `owner.qrSubtitle` | Kode yang ditempel di meja dan pintu. Setiap kode membuka menu tanpa login. |
| `owner.qrAdd` | Tambah kode QR |
| `owner.qrEmpty` | Belum ada kode QR. |
| `owner.qrPreview` | Kode QR {label} |
| `owner.qrCreated` | Dibuat {date} |
| `owner.qrRotatedAt` | Token diganti {date} |
| `owner.qrDownload` | Unduh PNG |
| `owner.qrDownloadFor` | Unduh PNG {label} |
| `owner.qrEdit` | Ubah |
| `owner.qrEditFor` | Ubah {label} |
| `owner.qrRotate` | Ganti token |
| `owner.qrRotateFor` | Ganti token {label} |
| `owner.qrRotateTitle` | Ganti token {label}? |
| `owner.qrRotateBody` | QR {label} yang sudah dicetak akan langsung berhenti berfungsi. Pelanggan yang memindainya melihat pesan "Kode QR sudah tidak berlaku". Unduh dan tempel QR baru setelah ini. |
| `owner.qrRotated` | Token {label} sudah diganti. Unduh dan cetak QR yang baru. |
| `owner.qrLabel` | Nama kode |
| `owner.qrLabelPlaceholder` | Contoh: Meja 5 |
| `owner.qrActiveHelp` | Kode yang dimatikan menampilkan "Kode QR sudah tidak berlaku" sampai diaktifkan lagi. |
| `owner.qrAddedDone` | {label} sudah dibuat. Unduh dan cetak QR-nya. |
| `owner.qrSaved` | {label} tersimpan. |
| `owner.qrPrintTitle` | Cetak minimal 5 × 5 cm |
| `owner.qrPrintBody` | Tempel di tempat yang terang dan rata. Jika kode bocor atau disalahgunakan, ganti token. Kode lama langsung berhenti berfungsi. |
| `owner.logout` | Keluar |
| `owner.search` | Cari |
| `owner.save` | Simpan |
| `owner.saveChanges` | Simpan perubahan |
| `owner.active` | Aktif |
| `owner.inactive` | Nonaktif |
| `owner.nameRequired` | Nama wajib diisi |
| `owner.colActions` | Tindakan |
| `owner.colStatus` | Status |
| `owner.colName` | Nama |
| `owner.colLastActive` | Terakhir aktif |
| `owner.yesterday` | kemarin |
| `owner.minutes` | {n} menit |
| `owner.months` | {n} bulan |
| `owner.menuTitle` | Menu |
| `owner.menuCount` | {items} menu · {categories} kategori |
| `owner.menuSearchPlaceholder` | Cari menu… |
| `owner.menuEmpty` | Tidak ada menu yang cocok. |
| `owner.addItem` | Tambah menu |
| `owner.editItem` | Ubah {name} |
| `owner.colItem` | Menu |
| `owner.colCategory` | Kategori |
| `owner.colPrice` | Harga |
| `owner.promote` | Promosikan |
| `owner.promoteItem` | Promosikan {name} |
| `owner.promoteHelp` | Menu ini lebih sering muncul di rekomendasi. |
| `owner.markSoldOut` | Tandai habis |
| `owner.markSoldOutItem` | Tandai {name} habis |
| `owner.soldOutManualBy` | Manual · {name} {time} |
| `owner.soldOutManual` | Manual |
| `owner.stockOut` | Stok habis |
| `owner.categoryInactive` | Kategori nonaktif |
| `owner.itemName` | Nama menu |
| `owner.priceHelp` | Harga jual dalam rupiah, tanpa desimal |
| `owner.priceInvalid` | Isi harga dalam rupiah, contoh 22.000 |
| `owner.itemDescription` | Deskripsi (opsional) |
| `owner.itemDescriptionHelp` | Tampil di bawah nama menu, maks. 200 karakter |
| `owner.itemActive` | Tampil di menu |
| `owner.itemActiveHelp` | Nonaktif menyembunyikan menu dari pelanggan dan kasir. Riwayat pesanan tetap tersimpan. |
| `owner.categoryOptionInactive` | {name} (nonaktif) |
| `owner.categories` | Kategori |
| `owner.categoriesHelp` | Kategori nonaktif menyembunyikan semua menunya dari pelanggan dan kasir. |
| `owner.categoryName` | Nama kategori |
| `owner.categoryItemCount` | {n} menu |
| `owner.categoryActive` | Kategori {name} aktif |
| `owner.navSectionStock` | Stok |
| `owner.navIngredients` | Bahan & stok |
| `owner.navRestock` | Restock |
| `owner.navSectionReports` | Laporan |
| `owner.navHpp` | HPP & margin |
| `owner.navMore` | Lainnya |
| `owner.ingredientsTitle` | Bahan & stok |
| `owner.ingredientsSubtitle` | Stok dihitung dari resep setiap pesanan dibayar. |
| `owner.ingredientsEmpty` | Belum ada bahan. Tambahkan bahan pertama. |
| `owner.addIngredient` | Tambah bahan |
| `owner.editIngredientTitle` | Ubah bahan |
| `owner.colIngredient` | Bahan |
| `owner.colKind` | Jenis |
| `owner.colUnit` | Satuan |
| `owner.colStock` | Stok |
| `owner.colMinimum` | Minimum |
| `owner.colAvgCost` | Biaya rata-rata |
| `owner.kindRaw` | Bahan baku |
| `owner.kindResale` | Jual jadi |
| `owner.kindHelp` | Jual jadi: dibeli siap jual, misalnya croissant. |
| `owner.unitG` | g (gram) |
| `owner.unitMl` | ml (mililiter) |
| `owner.unitPcs` | pcs (buah) |
| `owner.unitLockedHelp` | Satuan terkunci karena bahan ini sudah punya riwayat stok atau dipakai di resep. |
| `owner.ingredientName` | Nama bahan |
| `owner.minStock` | Stok minimum |
| `owner.minStockHelp` | Status jadi Menipis saat stok sampai batas ini. |
| `owner.openingTitle` | Stok awal (opsional) |
| `owner.openingQty` | Jumlah stok awal |
| `owner.openingCost` | Total harga stok awal |
| `owner.openingHelp` | Isi keduanya: biaya rata-rata per satuan dihitung dari sini. |
| `owner.openingBoth` | Isi jumlah dan total harga, atau kosongkan keduanya |
| `owner.openingPreview` | Biaya rata-rata {cost} / {unit} |
| `owner.quantityInvalid` | Tulis angka, misalnya 1.250 atau 0,5 |
| `owner.totalCostInvalid` | Tulis total harga dalam rupiah, misalnya 108.000 |
| `owner.currentStock` | Stok sekarang {qty} {unit}, biaya rata-rata {cost}. Stok berubah lewat restock dan stock opname. |
| `owner.currentStockNoCost` | Stok sekarang {qty} {unit}, biaya belum ada. Stok berubah lewat restock dan stock opname. |
| `owner.ingredientActive` | Bahan aktif |
| `owner.ingredientActiveHelp` | Bahan nonaktif tidak bisa dipilih di resep dan restock. |
| `owner.stockOk` | Aman |
| `owner.stockLow` | Menipis |
| `owner.stockEmpty` | Habis |
| `owner.stockMinus` | Minus |
| `owner.stockNoCost` | Biaya belum ada |
| `owner.stockSummaryLabel` | Ringkasan stok |
| `owner.stockSummaryOk` | {n} aman |
| `owner.stockSummaryLow` | {n} menipis |
| `owner.stockSummaryEmpty` | {n} habis |
| `owner.stockSummaryMinus` | {n} minus |
| `owner.suppliers` | Pemasok |
| `owner.suppliersHelp` | Pemasok dipilih saat mencatat restock. Pemasok nonaktif tidak muncul di pilihan. |
| `owner.suppliersEmpty` | Belum ada pemasok. |
| `owner.supplierName` | Nama pemasok |
| `owner.supplierNote` | Catatan (opsional) |
| `owner.supplierActive` | Pemasok {name} aktif |
| `owner.newSupplier` | Pemasok baru |
| `owner.addSupplier` | Tambah pemasok |
| `owner.navModifiers` | Pilihan menu |
| `owner.itemTabsLabel` | Bagian menu |
| `owner.tabDetail` | Detail |
| `owner.tabRecipe` | Resep |
| `owner.tabGroups` | Pilihan |
| `owner.sellingPrice` | Harga jual |
| `owner.hpp` | HPP |
| `owner.margin` | Margin |
| `owner.colQuantity` | Jumlah |
| `owner.colUnitCost` | Biaya/unit |
| `owner.colCost` | Biaya |
| `owner.recipeEmpty` | Belum ada resep. Tambahkan bahan untuk satu porsi. |
| `owner.quantityOf` | Jumlah {name} |
| `owner.removeIngredient` | Hapus {name} dari resep |
| `owner.addIngredientToRecipe` | Tambah bahan |
| `owner.pickIngredient` | Pilih bahan |
| `owner.addLine` | Tambah |
| `owner.noCostTitle` | {name} belum punya biaya |
| `owner.noCostBody` | HPP dihitung tanpa bahan ini sampai ada restock dengan harga. Margin mungkin sedikit lebih rendah. |
| `owner.restockTitle` | Restock |
| `owner.restockSubtitle` | Catat bahan yang baru dibeli. Biaya rata-rata dihitung otomatis. |
| `owner.colTotalCost` | Total harga |
| `owner.colSupplier` | Pemasok |
| `owner.colDate` | Tanggal |
| `owner.colNewAvgCost` | Biaya rata-rata baru |
| `owner.restockField` | {field}, baris {n} |
| `owner.restockPickIngredient` | Pilih bahan |
| `owner.restockNoSupplier` | Tanpa pemasok |
| `owner.restockIngredientOption` | {name} ({unit}) |
| `owner.restockCost` | {cost} / {unit} |
| `owner.restockUp` | naik dari {cost} |
| `owner.restockDown` | turun dari {cost} |
| `owner.restockSame` | tetap |
| `owner.restockFirst` | biaya pertama |
| `owner.restockRemoveRow` | Hapus baris {n} |
| `owner.restockAddRow` | Tambah baris |
| `owner.restockTotal` | Total pembelian |
| `owner.restockSave` | Simpan {n} restock |
| `owner.restockSaved` | {n} restock tersimpan. Stok dan biaya rata-rata sudah diperbarui. |
| `owner.restockIngredientRequired` | Pilih bahan |
| `owner.restockDateInvalid` | Tanggal tidak boleh setelah hari ini |
| `owner.restockRowError` | Baris {n}: {message} |
| `owner.hppTitle` | HPP & margin |
| `owner.hppSubtitle` | Biaya per menu dari resep dan biaya rata-rata bahan |
| `owner.hppPeriod` | Periode |
| `owner.hppDownload` | Unduh CSV |
| `owner.hppAverage` | Rata-rata margin |
| `owner.hppAverageNote` | {n} menu dengan resep |
| `owner.hppLowCard` | Margin rendah |
| `owner.hppLowNote` | di bawah batas {pct}% |
| `owner.hppIncompleteCard` | Resep belum lengkap |
| `owner.hppIncompleteNote` | HPP belum akurat |
| `owner.hppCount` | {n} menu |
| `owner.hppCurrentTitle` | HPP dan margin saat ini |
| `owner.colMarginPct` | Margin % |
| `owner.colNote` | Catatan |
| `owner.hppLowMargin` | Margin rendah |
| `owner.hppIncomplete` | Resep belum lengkap |
| `owner.hppIncompleteShort` | belum lengkap |
| `owner.hppNoRecipe` | Resep belum ada |
| `owner.hppEmpty` | Belum ada menu aktif. |
| `owner.hppSalesTitle` | Penjualan per periode |
| `owner.hppSalesHelp` | Dari pesanan yang dibayar. HPP dicatat saat pembayaran, jadi tidak berubah saat biaya bahan berubah. |
| `owner.hppSalesEmpty` | Belum ada penjualan di periode ini. |
| `owner.colSold` | Terjual |
| `owner.colRevenue` | Pendapatan |
| `owner.colUncosted` | Porsi tanpa HPP |
| `owner.hppSalesTotal` | Total |
| `owner.hppUncostedNote` | {n} porsi tanpa HPP tercatat |
| `owner.hppSalesCsvTitle` | Penjualan {month} |
| `owner.navOrders` | Pesanan & refund |
| `owner.navStockCount` | Stock opname |
| `owner.navVariance` | Selisih stok |
| `owner.countTitle` | Stock opname |
| `owner.countSubtitle` | Hitung stok fisik mingguan |
| `owner.countSubtitleLast` | Hitung stok fisik mingguan · terakhir {date} |
| `owner.countInfoTitle` | Masukkan jumlah fisik di rak |
| `owner.countInfoBody` | Selisih dengan stok sistem wajib diberi alasan. Kosongkan bahan yang tidak dihitung; stoknya tidak berubah. Disimpan dengan PIN pemilik dan tercatat di log audit. |
| `owner.colSystemStock` | Stok sistem |
| `owner.colCountedStock` | Stok fisik |
| `owner.colDifference` | Selisih |
| `owner.colReason` | Alasan |
| `owner.countField` | {field} {name} |
| `owner.countPickReason` | Pilih alasan |
| `owner.countReasonMissing` | Wajib diisi karena ada selisih |
| `owner.countReasonWaste` | Terbuang |
| `owner.countReasonSpillage` | Tumpah |
| `owner.countReasonCountingError` | Salah hitung |
| `owner.countReasonStaffUse` | Dipakai staf |
| `owner.countReasonOther` | Lainnya |
| `owner.countNothing` | Isi stok fisik untuk bahan yang dihitung. |
| `owner.countNoDifference` | {n} bahan dihitung · tidak ada selisih |
| `owner.countProgress` | {done} dari {total} selisih sudah diberi alasan |
| `owner.countSave` | Simpan & masukkan PIN |
| `owner.countPinTitle` | Masukkan PIN pemilik |
| `owner.countPinSummary` | {n} bahan dihitung · {m} selisih disesuaikan |
| `owner.countSaved` | Stock opname tersimpan: {n} bahan dihitung, {m} disesuaikan. |
| `owner.countSeeReport` | Lihat selisih stok |
| `owner.countEmpty` | Belum ada bahan aktif. Tambahkan bahan di Bahan & stok. |
| `owner.varianceTitle` | Selisih stok |
| `owner.varianceSubtitle` | Stok teoretis (dari resep) dibanding stok fisik, {n} stock opname terakhir |
| `owner.colLatestCount` | Opname terakhir |
| `owner.colPercent` | % |
| `owner.colAverageCounts` | Rata-rata {n} opname |
| `owner.colTrend` | Tren selisih ({n} opname) |
| `owner.colTopReason` | Alasan terbanyak |
| `owner.varianceHighlightTitle` | {name} paling banyak selisih |
| `owner.varianceHighlightBody` | Rata-rata {percent} per stock opname, terbanyak karena {reason}. |
| `owner.varianceHighlightBodyNoReason` | Rata-rata {percent} per stock opname. |
| `owner.varianceTrend` | Tren selisih {name}: {values} |
| `owner.varianceNotCounted` | tidak dihitung |
| `owner.varianceEmpty` | Belum ada stock opname. Selisih muncul di sini setelah stock opname pertama. |
| `owner.varianceStart` | Mulai stock opname |
| `owner.ordersTitle` | Pesanan & refund |
| `owner.ordersSubtitleToday` | Semua pesanan hari bisnis ini |
| `owner.ordersSubtitleDay` | Semua pesanan hari bisnis {date} |
| `owner.ordersDay` | Hari bisnis |
| `owner.ordersSearch` | Cari |
| `owner.ordersSearchPlaceholder` | Nomor atau ref transaksi |
| `owner.ordersTabOrders` | Pesanan |
| `owner.ordersTabRefunds` | Refund |
| `owner.ordersColNumber` | No. |
| `owner.ordersColTime` | Waktu |
| `owner.ordersColChannel` | Saluran |
| `owner.ordersColTotal` | Total |
| `owner.ordersColStatus` | Status |
| `owner.ordersChannelCounter` | Kasir |
| `owner.ordersChannelQr` | QR {table} |
| `owner.ordersOpen` | lihat detail |
| `owner.ordersEmpty` | Belum ada pesanan di hari ini. |
| `owner.ordersNoMatch` | Tidak ada pesanan yang cocok. |
| `owner.orderCardTitle` | Pesanan {number} |
| `owner.orderCreated` | Dibuat |
| `owner.orderVoidedBy` | Dibatalkan oleh |
| `owner.orderRefundLine` | Refund {amount} |
| `owner.orderSeeRefund` | Lihat refund |
| `owner.refundOpenCount` | {n} refund menunggu |
| `owner.refundOpen` | lihat refund |
| `owner.refundColRequested` | Diminta |
| `owner.refundColReason` | Alasan |
| `owner.refundsEmpty` | Belum ada refund. |
| `owner.refundRequested` | Diminta |
| `owner.refundDone` | Sudah dikembalikan |
| `owner.refundTitle` | Refund {number} |
| `owner.refundAmount` | Jumlah |
| `owner.refundReason` | Alasan |
| `owner.refundVoidedBy` | Dibatalkan oleh |
| `owner.refundVoidedApproved` | {name} · disetujui {owner} (PIN) |
| `owner.refundVoidedOwnPin` | {name} (PIN pemilik) |
| `owner.refundBySystem` | Sistem · dibayar setelah kedaluwarsa |
| `owner.refundLatePayment` | Dibayar setelah waktu habis, menu sudah tidak tersedia |
| `owner.refundTime` | Waktu |
| `owner.refundPaymentRef` | Ref gateway |
| `owner.refundStock` | Stok |
| `owner.refundStockReturned` | Bahan dikembalikan (belum disiapkan) |
| `owner.refundStockWasted` | Bahan dicatat terbuang (sudah disiapkan) |
| `owner.refundStockNone` | Tidak ada perubahan stok |
| `owner.refundGatewayRef` | Ref refund |
| `owner.refundProcessedBy` | Ditandai oleh |
| `owner.refundStepFind` | Buka dashboard gateway, cari transaksi {ref} |
| `owner.refundStepFindManual` | Cari pembayaran {ref} di aplikasi bank atau e-wallet |
| `owner.refundStepPay` | Proses refund {amount} ke pelanggan |
| `owner.refundStepMark` | Isi ref refund dari gateway, lalu tandai sudah dikembalikan |
| `owner.refundGatewayRefField` | Ref refund gateway (wajib) |
| `owner.refundGatewayRefHelp` | ID refund dari dashboard gateway |
| `owner.refundGatewayRefMissing` | Isi ref refund dari gateway dulu. |
| `owner.refundMark` | Tandai sudah dikembalikan |
| `owner.refundMarkHint` | Butuh PIN pemilik · tercatat di log audit |
| `owner.refundPinTitle` | Masukkan PIN Anda untuk melanjutkan |
| `owner.refundPinFor` | Refund {number} · {amount} sudah dikembalikan |
| `owner.refundSaved` | Refund {number} ditandai sudah dikembalikan. |
| `owner.restockEmpty` | Belum ada bahan aktif. Tambahkan dulu di Bahan & stok. |
| `owner.saveRecipe` | Simpan resep |
| `owner.recipeSaved` | Resep tersimpan. |
| `owner.groupsHelp` | Centang grup pilihan yang ditawarkan menu ini. Urutannya sama dengan yang dilihat pelanggan. |
| `owner.moveUp` | Naikkan {name} |
| `owner.moveDown` | Turunkan {name} |
| `owner.saveGroups` | Simpan pilihan |
| `owner.groupsSaved` | Pilihan tersimpan. |
| `owner.modifiersTitle` | Pilihan menu |
| `owner.modifiersSubtitle` | Ukuran, gula, es dan tambahan yang bisa dipilih pelanggan |
| `owner.addGroup` | Tambah grup |
| `owner.groupsEmpty` | Belum ada grup pilihan. |
| `owner.groupRequired` | Wajib · pilih {n} |
| `owner.groupRequiredRange` | Wajib · pilih {min}–{max} |
| `owner.groupOptional` | Opsional · maks {n} |
| `owner.groupUsedIn` | dipakai di {n} menu |
| `owner.noStockEffect` | Tidak mengubah stok |
| `owner.groupName` | Nama grup |
| `owner.groupActive` | Grup {name} aktif |
| `owner.groupLimitsHelp` | Minimal 1 berarti pelanggan wajib memilih. |
| `owner.minSelect` | Minimal pilih |
| `owner.minSelectHelp` | 0 = opsional, 1 atau lebih = wajib |
| `owner.maxSelect` | Maksimal pilih |
| `owner.countInvalid` | Isi angka 0–10 |
| `owner.minAboveMax` | Minimal tidak boleh lebih dari maksimal |
| `owner.optionsOf` | Opsi {name} |
| `owner.colOption` | Opsi |
| `owner.colPriceDelta` | Tambahan harga |
| `owner.colStockEffect` | Pengaruh ke stok (per porsi) |
| `owner.optionsEmpty` | Belum ada opsi. |
| `owner.optionDefault` | Default |
| `owner.optionActive` | Opsi {name} aktif |
| `owner.addOption` | Tambah opsi |
| `owner.editOptionTitle` | Ubah opsi |
| `owner.optionName` | Nama opsi |
| `owner.priceDeltaHelp` | Tulis minus untuk potongan, misalnya -2.000. 0 = gratis. |
| `owner.priceDeltaInvalid` | Tulis harga dalam rupiah, misalnya 5.000 atau -2.000 |
| `owner.optionDefaultHelp` | Sudah terpilih saat pelanggan membuka menu. |
| `owner.optionDefaultSingleHelp` | Sudah terpilih saat pelanggan membuka menu. Grup ini hanya punya satu default. |
| `owner.optionActiveLabel` | Opsi aktif |
| `owner.optionActiveHelp` | Opsi nonaktif tidak ditawarkan ke pelanggan dan kasir. |
| `owner.deltaHelp` | Tambahan atau pengurangan bahan per porsi, dalam satuan bahan. Tulis minus untuk bahan yang berkurang. |
| `owner.deltaInvalid` | Tulis angka selain 0, misalnya 9 atau -150 |
| `owner.addDelta` | Tambah bahan |
| `owner.removeDelta` | Hapus bahan ini |
| `owner.usedInMenu` | Dipakai di menu |
| `owner.notUsedInMenu` | Belum dipakai. Pasang grup ini di tab Pilihan pada halaman Menu. |
| `owner.newCategory` | Kategori baru |
| `owner.addCategory` | Tambah |
| `owner.usersTitle` | Pengguna & perangkat |
| `owner.usersSubtitle` | Siapa yang boleh masuk, dan di perangkat mana |
| `owner.addUser` | Tambah pengguna |
| `owner.addUserHelp` | Staf dan barista masuk dengan PIN di tablet terdaftar. |
| `owner.userAdded` | {name} sudah ditambahkan dan bisa masuk dengan PIN. |
| `owner.colRole` | Peran |
| `owner.colSignIn` | Masuk dengan |
| `owner.signInOwner` | Email + PIN |
| `owner.signInPin` | PIN · tablet terdaftar |
| `owner.resetPin` | Reset PIN |
| `owner.resetPinFor` | Reset PIN {name} |
| `owner.resetPinHelp` | Sesi {name} yang masih terbuka akan berakhir, lalu {name} masuk dengan PIN baru. |
| `owner.pinReset` | PIN {name} sudah diganti. |
| `owner.savePin` | Simpan PIN |
| `owner.pinNew` | PIN baru |
| `owner.pinRepeat` | Ulangi PIN |
| `owner.pinHelp` | 4–6 angka |
| `owner.pinInvalid` | PIN harus 4–6 angka |
| `owner.pinMismatch` | PIN tidak sama |
| `owner.devicesTitle` | Perangkat terdaftar |
| `owner.devicesEmpty` | Belum ada perangkat terdaftar. |
| `owner.registerThisDevice` | Daftarkan perangkat ini |
| `owner.registerDeviceHelp` | Browser ini menjadi tablet kasir: staf bisa masuk dengan PIN di sini. |
| `owner.register` | Daftarkan |
| `owner.deviceName` | Nama perangkat |
| `owner.deviceNamePlaceholder` | Contoh: Tablet kasir |
| `owner.deviceRegistered` | {name} sudah terdaftar. |
| `owner.openCounterLogin` | Buka halaman masuk kasir |
| `owner.colDevice` | Perangkat |
| `owner.colKind` | Jenis |
| `owner.colRegistered` | Didaftarkan |
| `owner.registeredBy` | {date} · oleh {name} |
| `owner.deviceCounter` | Kasir |
| `owner.deviceKitchen` | Dapur |
| `owner.deviceOther` | Lainnya |
| `owner.deviceRevoked` | Dicabut |
| `owner.deactivate` | Nonaktifkan |
| `owner.deactivateFor` | Nonaktifkan {name} |
| `owner.deactivateTitle` | Nonaktifkan {name}? |
| `owner.deactivateBody` | {name} tidak bisa masuk lagi dan hilang dari daftar nama di tablet. Sesi yang masih terbuka langsung berakhir. Riwayat pesanan dan log audit tetap tersimpan. |
| `owner.userDeactivated` | {name} sudah dinonaktifkan. |
| `owner.activate` | Aktifkan |
| `owner.activateFor` | Aktifkan {name} |
| `owner.userActivated` | {name} aktif lagi dan bisa masuk dengan PIN. |
| `owner.revoke` | Cabut |
| `owner.revokeFor` | Cabut {name} |
| `owner.revokeTitle` | Cabut {name}? |
| `owner.revokeBody` | Staf tidak bisa masuk dengan PIN di {name} lagi, dan yang sedang masuk langsung keluar. Untuk memakainya lagi, daftarkan ulang dari perangkat itu. |
| `owner.deviceRevokedDone` | {name} sudah dicabut. |
| `owner.boardNoteTitle` | Layar antrean TV tidak perlu didaftarkan |
| `owner.boardNoteBody` | Halaman /board hanya menampilkan nomor pesanan, tanpa data pribadi. |
| `owner.settingsTitle` | Pengaturan |
| `owner.settingsSubtitle` | Berlaku untuk semua perangkat. Setiap perubahan tercatat di log audit. |
| `owner.settingsSaved` | Pengaturan tersimpan. |
| `owner.percentInvalid` | Isi angka 0–100, contoh 11 atau 12,5 |
| `owner.settingsShop` | Toko |
| `owner.shopName` | Nama toko |
| `owner.timezone` | Zona waktu |
| `owner.timezoneWib` | Asia/Jakarta (WIB) |
| `owner.cutoff` | Hari bisnis berganti pukul |
| `owner.cutoffHelp` | Pesanan sebelum {time} ikut hari sebelumnya |
| `owner.orderingEnabled` | Terima pesanan lewat QR |
| `owner.orderingEnabledHelp` | Matikan saat tutup atau kewalahan. Pelanggan melihat layar "Pemesanan sedang ditutup". |
| `owner.settingsTax` | Pajak dan biaya |
| `owner.taxRate` | Tarif pajak (PB1) |
| `owner.taxRateHelp` | Isi jika toko memungut PB1 |
| `owner.serviceCharge` | Biaya layanan |
| `owner.serviceChargeHelp` | Ditambahkan ke total |
| `owner.taxInclusive` | Harga menu sudah termasuk pajak |
| `owner.taxInclusiveOn` | Total = subtotal + biaya layanan. Pajak dihitung dari dalam harga. |
| `owner.taxInclusiveOff` | Total = subtotal + biaya layanan + pajak. Pajak ditambahkan di atas harga. |
| `owner.settingsPayment` | Pembayaran |
| `owner.qrisDynamic` | QRIS dinamis per pesanan |
| `owner.qrisGatewayMock` | Gateway: mode sandbox (mock) · webhook terverifikasi |
| `owner.qrisGateway` | Gateway terhubung · webhook terverifikasi |
| `owner.paymentExpiry` | Batas waktu pembayaran |
| `owner.paymentExpiryHelp` | Lewat dari ini pesanan kedaluwarsa dan stok dilepas |
| `owner.cash` | Terima tunai |
| `owner.cashHelp` | Nonaktif: toko hanya menerima QRIS (D11). |
| `owner.manualPin` | Konfirmasi manual butuh PIN pemilik |
| `owner.manualPinHelp` | Untuk pembayaran lewat QR kios. Jika dimatikan, staf bisa konfirmasi sendiri dan tetap tercatat. |
| `owner.settingsOrders` | Pesanan |
| `owner.autoComplete` | Selesai otomatis setelah siap |
| `owner.autoCompleteHelp` | Jika tidak ditandai diambil |
| `owner.retention` | Simpan riwayat pesanan |
| `owner.retentionHelp` | Setelah itu dianonimkan |
| `owner.settingsReco` | Rekomendasi |
| `owner.lowMargin` | Batas margin rendah |
| `owner.lowMarginHelp` | Menu di bawah batas ini ditandai di laporan HPP & margin |
| `chip.awaiting` | Menunggu bayar |
| `chip.paid` | Baru |
| `chip.preparing` | Disiapkan |
| `chip.ready` | Siap diambil |
| `chip.completed` | Selesai |
| `chip.expired` | Kedaluwarsa |
| `chip.voided` | Dibatalkan |
| `pin.delete` | Hapus |
| `pin.keypad` | Papan PIN |
| `pin.progress` | {entered} digit dimasukkan |
| `pin.submit` | Masuk |
| `common.close` | Tutup |
| `common.cancel` | Batal |
| `common.loading` | Memuat… |
| `common.retry` | Coba lagi |
| `common.quantity` | Jumlah |
| `common.decrease` | Kurangi jumlah |
| `common.increase` | Tambah jumlah |
| `common.continue` | Lanjut |

Money format: `Rp 22.000`. Time: 24-hour (`18.30`). Dates: `8 Okt 2026`.

## 10. Accessibility checklist

- Contrast: all text and UI shapes meet WCAG 2.1 AA using the tokens in §4.2.
- Touch targets: ≥ 44 × 44 px on customer screens, ≥ 56 px on the Counter; 8 px gaps between targets.
- Focus: visible 3 px focus ring in `brand` outside a 2 px white band on every interactive element; logical tab order.
- Labels: every input has a visible label; icon-only controls have `aria-label`.
- Live regions: order status changes and errors use `aria-live="polite"`/`"assertive"` appropriately.
- Not colour alone: status uses text and icons together.
- Zoom: layouts work at 200 % text size; no horizontal scrolling at 360 px width.
- Motion: reduced-motion supported; nothing flashes more than 3 times per second.
- Language: `lang="id"`; correct `inputmode` for PIN and numeric fields (`inputmode="numeric"`, `autocomplete="off"` for PINs).
- Test with axe and a manual keyboard-only pass on customer screens before Phase 1 is signed off.

**Automated checks (P3-08).** These run with `npm run test:e2e` and `npm run verify`:

- **axe** (WCAG 2.1 A and AA, no serious or critical issues) on every screen and dialog: customer C-01 to C-08 (`accessibility.spec.ts`); Counter S-01, S-02 with an order, a cart, the user menu and the lock overlay, S-03, S-04, S-06, S-07, S-08, S-09 and S-10 (`counter-accessibility.spec.ts`); T-01 empty and with a number (`board.spec.ts`); owner O-01 to O-16 with their panels and confirm dialogs (`owner-accessibility.spec.ts`). Checks wait for finite animations to end, so a dialog is measured once it has faded in.
- **Zoom:** no customer screen or open dialog scrolls sideways at 360 px, at 100 % and 200 % text (`accessibility.spec.ts`). Rows that hold a price and controls wrap instead of overflowing; the cart bar grows in height.
- **Keyboard:** the customer order flow works with the keyboard alone (`accessibility.spec.ts`).
- **Tone of address** (§9): customer strings never say "Anda", owner strings never say "kamu" or "-mu" (`tests/unit/i18n.test.ts`). Shared `error.*`, `auth.*`, `common.*` and `pin.*` messages, and Counter copy, are not checked.
- **Lighthouse** (`npm run perf:menu`, production build, mobile throttled): run by hand; at P3-08 the menu scored 100 performance, 100 accessibility, 100 best practices.

Not automated: touch-target sizes, reduced motion and contrast of non-text shapes beyond what axe covers.

## 11. Figma deliverables and handoff

> Since the redesign (R-01, 2026-12-01) the code and §4 are the design source. The Figma file shows the earlier coffee-brown design; the list below describes how it was built and is kept for reference.

1. **File structure:** pages `Foundations`, `Components`, `Customer`, `Counter`, `Board`, `Owner`, `Prototype flows`.
2. **Variables:** colour, spacing, radius and type tokens exactly as in §4; light mode only at first.
3. **Components** with all states in §5 as variants.
4. **Frames** named by screen ID and state, e.g. `C-05 Payment / default`, `C-05 Payment / expired`, `S-02 Counter / new order`.
5. **Prototype flows** for: (a) customer happy path C-01 → C-07, (b) sold-out at checkout, (c) payment expired, (d) counter walk-in order, (e) manual payment confirmation with owner PIN, (f) owner void.
6. **Annotations** where behaviour is not obvious (timers, auto-update, sound).
7. **Demo content** uses the seeded menu and the real recommendation output from the Apriori run (never invented percentages).
8. Export tokens to a `tokens.json` (or copy values into `tailwind.config`) so the code and Figma stay in sync.

Priority order for Figma if time is short: C-01 to C-07 and C-08, S-02, S-04, T-01, then owner O-03, O-09, then the rest.

## 12. Open design questions

| # | Question | Default until answered |
|---|---|---|
| DQ1 | Binary Brew logo and colours | Answered 2026-12-01: the owner's logo, redrawn as SVG (§4.1), and the Indigo Batik Cap palette (§4.2) |
| DQ2 | Real menu photos | Letter tiles |
| DQ3 | Does the shop have a TV or monitor for the board? | Design for it; any browser works |
| DQ4 | Preferred tablet size | Design at 1280×800, support 1024×768 |
| DQ5 | Opening hours text for the closed state | Hide the hours line |
