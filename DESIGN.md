---
name: Binary Brew
description: QR self-order, queue and POS for a small coffee shop, set in the Indigo Batik Cap world.
colors:
  bg: "#f2f5fc"
  surface: "#ffffff"
  surface-sunken: "#e6ecf8"
  ink: "#13204a"
  ink-muted: "#4e5a7e"
  line: "#d5ddee"
  border-strong: "#6f7b9e"
  brand: "#3563c0"
  brand-pressed: "#2b52a3"
  brand-dark: "#1b2c6e"
  on-brand: "#ffffff"
  on-brand-muted: "#dce4f7"
  select: "#e2eafb"
  price: "#24418f"
  signal: "#e9a23b"
  signal-soft: "#fcefd9"
  on-signal-soft: "#7a4a00"
  danger: "#b3261e"
  danger-pressed: "#8f1e18"
  danger-soft: "#fbe1de"
  success: "#1e7044"
  success-soft: "#dcf1e4"
  info: "#2b52a3"
  info-soft: "#e2eafb"
  status-expired-bg: "#eceef3"
  status-expired-fg: "#4b5160"
  status-voided-fg: "#9b2a21"
  board-bg: "#0e1940"
  board-ready-tile: "#2a2f5e"
  board-text-muted: "#a8b5db"
  board-preparing: "#9dbbff"
  board-ready: "#f2b24c"
typography:
  display:
    fontFamily: "Roboto Mono, ui-monospace, Cascadia Mono, Consolas, monospace"
    fontSize: "clamp(3.5rem, 12vw, 6rem)"
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: "-1px"
    fontFeature: "tnum"
  amount:
    fontFamily: "Roboto Mono, ui-monospace, Cascadia Mono, Consolas, monospace"
    fontSize: "max(1.5rem, min(2.5rem, 11vw))"
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: "-1px"
    fontFeature: "tnum"
  headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Noto Sans, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.33
    letterSpacing: "-0.5px"
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Noto Sans, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.33
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Noto Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Noto Sans, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.25
  caption:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, Noto Sans, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.38
  figure:
    fontFamily: "Roboto Mono, ui-monospace, Cascadia Mono, Consolas, monospace"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.25
    fontFeature: "tnum"
rounded:
  control: "8px"
  card: "12px"
  key: "16px"
  sheet: "20px"
  pill: "999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
  "8": "32px"
  "12": "48px"
components:
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.on-brand}"
    typography: "{typography.label}"
    rounded: "{rounded.card}"
    height: "48px"
    padding: "0 20px"
  button-primary-pressed:
    backgroundColor: "{colors.brand-pressed}"
    textColor: "{colors.on-brand}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.brand}"
    typography: "{typography.label}"
    rounded: "{rounded.card}"
    height: "48px"
    padding: "0 20px"
  button-secondary-pressed:
    backgroundColor: "{colors.surface-sunken}"
  button-destructive:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.on-brand}"
    typography: "{typography.label}"
    rounded: "{rounded.card}"
    height: "48px"
    padding: "0 20px"
  button-ghost:
    textColor: "{colors.brand}"
    typography: "{typography.label}"
    rounded: "{rounded.card}"
    height: "48px"
    padding: "0 20px"
  button-ghost-pressed:
    backgroundColor: "{colors.select}"
  add-button:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.on-brand}"
    rounded: "{rounded.pill}"
    size: "44px"
  category-pill:
    textColor: "{colors.on-brand}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    height: "44px"
    padding: "0 16px"
  category-pill-active:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.brand-dark}"
  menu-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "12px"
  letter-tile:
    backgroundColor: "{colors.select}"
    textColor: "{colors.price}"
    rounded: "{rounded.control}"
    width: "88px"
    height: "66px"
  cart-bar:
    backgroundColor: "{colors.brand-dark}"
    textColor: "{colors.on-brand}"
    height: "64px"
    padding: "8px 16px"
  cart-count:
    backgroundColor: "{colors.signal}"
    textColor: "{colors.brand-dark}"
    rounded: "{rounded.pill}"
    size: "32px"
  order-number-field:
    backgroundColor: "{colors.brand-dark}"
    textColor: "{colors.on-brand}"
    typography: "{typography.display}"
    rounded: "{rounded.sheet}"
    padding: "32px 16px 36px"
  order-number-field-ready:
    textColor: "{colors.signal}"
  status-chip-ready:
    backgroundColor: "{colors.signal-soft}"
    textColor: "{colors.on-signal-soft}"
    typography: "{typography.caption}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
  qr-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "16px"
---

# Design System: Binary Brew

## Overview

**Creative North Star: "The Indigo Batik Cap"**

The logo's white 0}0 line mark is stamped like a batik cap onto deep indigo cloth. Indigo and the logo's blue own whole regions of a screen: the header band, the category rail, the cart bar and the order-number field. Content sits apart from them on a cool off-white ground, in white cards with soft blue-tinted shadows. The world refuses both the café default (cream, brown, serif) and the code default (black, green mono); "binary {brew}" shows up as precise details, the monospace numbers and the stamped mark, never as a terminal costume.

Density is calm and mobile-first: one 480 px column, 44 px touch targets, one primary action per screen. Colour carries meaning sparingly. Blue says "act here", indigo says "this is the shop" or "this is your number", and amber says "this is your order's moment" and nothing else. On the status screen the order number is the only headline, huge in mono on indigo, and it changes state in place.

The prose spec is `docs/04-design-brief.md` §4 to §8; it holds the full token tables and every contrast ratio. The customer surfaces (C-01 to C-08, redesign R-02) are the first built expression, the Counter tablet (S-01 to S-10, R-03) the second, at its own density (targets 56 px and up), the queue board (T-01, R-04) the third, read from 5 m, and the owner pages (O-01 to O-16, R-05) the fourth, at laptop density with long tables.

**Key Characteristics:**

- Indigo (`brand-dark`) and logo blue (`brand`) fields run edge to edge; the content column stays 480 px.
- The 0}0 motif is printed faintly inside indigo and blue fields only.
- Numbers, prices, table and order numbers in Roboto Mono, medium weight; all other text in the system sans.
- Amber (`signal`) marks an order's own moment and nothing else.
- Flat white cards with one soft shadow each; no borders as decoration.
- WCAG 2.1 AA and 360 px at 200 % text, enforced by axe and reflow e2e tests.

## Colors

A cool indigo-and-blue palette on a blue-white ground, with one warm amber reserved for a single meaning.

### Primary

- **Logo Blue** (`brand`): the logo badge, primary buttons, the round add button, links, the category rail, the focus ring, text selection and the caret. Pressed state is **Pressed Blue** (`brand-pressed`).
- **Batik Indigo** (`brand-dark`): the fields that carry the shop's identity: the C-01 header band, the C-03 sticky band, the C-05 payment band, the C-06 order-number field, the cart bar and the logo band on edge states. White text (`on-brand`) and **Mist on Indigo** (`on-brand-muted`) for secondary text.

### Secondary

- **Price Indigo** (`price`): every price on white, and the letter in the menu letter tile.
- **Selection Wash** (`select`): letter tiles, selected and pressed rows, the pressed ghost button, the "Rekomendasi" tag, edge-state icon discs.

### Tertiary

- **Order Amber** (`signal`): the cart count, the C-06 number and heading at Ready, a new order on the Counter, Ready on the board. A fill, or text on indigo; never text on white. **Amber Wash** (`signal-soft`) with **Amber Ink** (`on-signal-soft`) form the Ready chip and the Ready tracker step.

### Neutral

- **Blue-White Ground** (`bg`): the page.
- **Card White** (`surface`): cards, sheets, dialogs, the QR card.
- **Sunken Wash** (`surface-sunken`): wells, the pressed secondary button, the completed chip.
- **Indigo Ink** (`ink`) and **Slate Ink** (`ink-muted`): primary and secondary text.
- **Hairline** (`line`): dividers only. **Control Edge** (`border-strong`): input, secondary-button and tag borders, scrollbar thumbs.
- Feedback: `danger`, `success`, `info` with their soft washes; status-chip and board colours as listed in the frontmatter and docs/04 §4.2.

### Named Rules

**The One Moment Rule.** Amber marks an order's own moment (the customer's cart count, their number at Ready, a new order at the Counter, Ready on the board) and nothing else: not tabs, links, warnings or decoration. Non-order warnings use `danger` or `info`.

**The Amber Never On White Rule.** `signal` is a fill or text on indigo. As text on white it fails contrast (2.2:1); use `on-signal-soft` on `signal-soft` instead.

**The Dark-On-White QR Rule.** The payment QR is always `ink` modules on a `surface` square with a four-module quiet zone, on a white card overlapping the indigo band. Never tint, invert or place it on indigo.

**The Token-Only Rule.** Tailwind's default palette is removed (`--color-*: initial`); only the tokens above compile. A hard-coded colour is a defect.

## Typography

**Body Font:** system UI stack (-apple-system, Segoe UI, Roboto, Noto Sans, system-ui)
**Label/Mono Font:** Roboto Mono, variable 300 to 700, upright and italic, bundled through `next/font/local` so it loads from the app on the shop LAN (fallback ui-monospace, Cascadia Mono, Consolas)

**Character:** a plain, fast system sans for everything a customer reads, and the logo's own monospace for everything a customer counts. The mono carries the brand; the sans carries the meaning.

### Hierarchy

- **Display** (mono 500, 56 to 96 px fluid, 1.1, -1px): the order number on C-06, and nowhere else on the customer side.
- **Amount** (mono 500, 40 px, shrinking to 24 px before the digits would overflow 360 px at 200 % text): the C-05 payment amount.
- **Headline** (700, 24 px, 1.33): screen titles and the C-01 greeting on indigo.
- **Title** (700, 18 px, 1.33): section titles, the shop name in the header band, the Ready heading on C-06.
- **Body** (400, 16 px, 1.5): descriptions and sentences; customer inputs never go below 16 px.
- **Label** (600, 16 px, 1.25): buttons, item names, category pills, the cart bar text.
- **Caption** (400, 13 px, 1.38): metadata only, never critical information.
- **Figure** (mono 500, 16 px): prices, totals, quantities, times and the table number.
- **Owner stat** (28 px on a laptop, Headline below it): the O-02 stat-card values, mono medium when they are figures. A figure too wide for a phone card at 24 px (the "Jam tersibuk" range) drops to Title on a phone.

### Named Rules

**The Numbers-Only Mono Rule.** Monospace sets numbers and data (prices, totals, counts, table and order numbers, times, the "HABIS" tag) and the logo. Sentences, labels and headings stay in the sans; in a sentence with a number, only the number is mono (the C-05 countdown).

**The Medium Mono Rule.** Mono figures are medium (500), never bold, so they read as the logo's lettering rather than a terminal. The `display` and `amount` tokens default to 800 for sans use; mono numbers must set medium explicitly. Two exceptions are bold (700): the amber cart count, and the queue board's numbers (TV only, read from 5 m). The wordmark alone uses light (300) and italic.

**The Tabular Rule.** `font-mono` always sets tabular figures, so totals align and numbers change in place without jitter.

## Layout

Mobile-first single column: 16 px side gutters, content max 480 px centred (header content 448 px). Indigo bands and the blue category rail run edge to edge regardless of the column. Spacing follows Tailwind's 4 px grid; the observed rhythm is 4, 8, 12, 16, 24, 32, 48.

- C-01: the indigo header band (badge, shop name, mono table number, "Pesanan saya", the greeting) scrolls away; the blue category rail sticks to the top; the cart bar floats at the bottom with safe-area padding.
- C-03: a compact sticky indigo band with back link and title.
- C-05: an indigo band with title, amount and countdown; the white QR card overlaps it from below (negative 80 px offset).
- C-06: wordmark, then the indigo order-number field, the tracker, the items card.
- C-08 and the empty cart: the compact logo band, then one centred icon, title, sentence and action.

**The 360 at 200 Rule.** Every customer screen and open dialog fits 360 px wide at 100 % and 200 % text without sideways scroll (enforced in `tests/e2e/accessibility.spec.ts`). Rows wrap rather than truncate; the tracker flips from row to stack through a container query in rem; the amount stops growing before it overflows.

## Elevation & Depth

Depth is soft and tonal: white cards lift off the blue-white ground with an ink-tinted shadow, and the indigo fields provide the strong contrast instead of shadows. There are exactly three elevations plus a utility thumb shadow; no heavy or hard-offset shadows.

### Shadow Vocabulary

- **Card** (`0 1px 2px #13204a0f, 0 2px 8px #13204a0f`): menu cards, the items card, the receipt slip, the category rail's lower edge.
- **Sheet** (`0 -4px 24px #13204a24`): bottom sheets and the floating cart bar.
- **Dialog** (`0 12px 32px #13204a2e, 0 2px 6px #13204a14`): dialogs and the QR card over the indigo band.

### Named Rules

**The Indigo Carries Weight Rule.** Emphasis comes from an indigo field, not a deeper shadow. Do not add elevation steps.

## Shapes

Gently rounded throughout: inputs 8 px, cards and buttons 12 px, PIN keys and large tiles 16 px, sheets, the order-number field and the QR card 20 px. Round shapes (999 px) are reserved for the logo badge, the add button, category pills, chips, the cart count and tracker steps. Borders are functional: `border-strong` edges controls and the mono "HABIS" tag; `line` divides; the receipt uses dashed `border-strong` rules like a printed slip.

### The Motif

The `motif` utility prints the 0}0 mark as a half-drop repeat (96 × 80 px tile) at 8 % of the field's text colour, behind content and ignored by assistive technology. The board sets `--motif-size: 192px 160px` and `--motif-opacity: 0.05`, so the marks read as stamps at 5 m rather than speckle.

**The Indigo Field Rule.** The motif goes only on `brand-dark` or `brand` fields (header bands, the cart bar, the order-number field, the logo band, the board), at most once per region. Never behind cards, body text, inputs or the QR. It never carries meaning.

## Components

### Buttons

Confident and plain: one primary per screen.

- **Shape:** gently rounded (12 px); 48 px high on customer screens, 60 px on the Counter.
- **Primary:** Logo Blue fill, white label; pressed is Pressed Blue.
- **Secondary:** white with a 1.5 px Control Edge border and blue label; pressed is Sunken Wash.
- **Ghost:** blue label only; pressed is Selection Wash. **Destructive:** `danger` fill.
- **Inverse:** for indigo fields (the Counter header, S-01): white label with a 1.5 px half-transparent Mist border; pressed is Logo Blue.
- **States:** disabled is 40 % opacity; loading keeps the label and adds a spinner; focus is the shared focus ring.
- **Add button:** a 44 px Logo Blue circle with a plus icon on every menu card.

### Focus

A 3 px Logo Blue outline, offset 2 px, with a 2 px white band, so it reads on white cards and indigo fields alike. Every interactive element uses it. The owner sidebar and phone top bar hold white controls, including the white current-page pill, so they set `--focus-color` to white and `--focus-gap` to Batik Indigo: a white ring with an indigo gap (13:1 against the indigo).

### Chips

- **Status chip:** pill, icon plus text always (never colour alone), sizes S (caption) and L (body). Ready is Amber Wash with Amber Ink; other statuses use their own token pairs.
- **Owner tag:** a caption pill. Positive states (Tersedia, Aktif, stock Aman) use `success-soft` with `success` text, never amber: on the owner pages there is no order moment to mark.
- **Rekomendasi tag:** Selection Wash pill with a small sparkle icon and blue caption, next to the price; hidden when sold out.
- **HABIS tag:** mono caption, uppercase, 0.12em tracking, Control Edge border, 8 px radius.

### Cards / Containers

- **Corner Style:** 12 px (cards), 20 px (receipt slip, QR card, order-number field).
- **Background:** Card White on the Blue-White Ground.
- **Shadow Strategy:** the Card elevation; the QR card uses Dialog.
- **Border:** none.
- **Internal Padding:** 12 px (menu card), 16 px (items card, receipt, QR card).

### Menu Card

Letter tile or photo (88 × 66 px, 8 px radius), item name in label weight, two-line description, mono price in Price Indigo, add button on the right. Sold out: greyed tile, muted price, HABIS tag, disabled add button; the card stays in the list. Price and button wrap below each other at large text.

### Navigation

- **Category rail:** sticky Logo Blue band of pills, scrolling horizontally. Idle pills are white text with a 1.5 px half-transparent Mist border; the active pill lifts to white with indigo text. Pressed is Pressed Blue. Pills are plain anchor links.

### Counter Header

The S-02 and S-10 header: a 64 px Batik Indigo band with the motif, the white wordmark, the staff chip (initials on Logo Blue, the lock countdown in mono) and the actions as inverse pills (Habis, Restock, sound, Keluar). A new order replaces the sound pill with the amber "Pesanan baru!" pill. "Pesanan QR ditutup" is a muted status line on the band, not a pill. The menu and queue below stay on the light ground: they are read all day, so the indigo stays in the band.

### Counter Tiles and Queue

Menu tiles are white cards (Card elevation, no border) with the mono letter tile, the item name and the mono price; sold out is Sunken Wash with the HABIS tag. Selected category and queue-filter pills are Batik Indigo; every pill is 56 px. Order cards carry the mono number (medium), the status chip, the age and one step button; a new order has a 3 px amber border for 5 s (other cards keep a transparent border of the same width, so nothing shifts).

### Cart Bar (signature)

A floating Batik Indigo bar with the motif and the Sheet shadow: amber count disc (mono, bold, indigo digits), "Lihat keranjang", the mono total and a chevron. It grows rather than overflows at large text. It is the primary action on C-01.

### Order-Number Field (signature)

The C-06 headline: a Batik Indigo field with the motif, the order number in mono Display, its label in a fixed-height cell beneath so nothing reflows. The Counter's S-04 success uses the same field: "Pembayaran berhasil" over the new number, amber and stamped once, then the instruction on white below. At Ready the number and the "Pesanan siap diambil!" heading turn amber in place, and the number is stamped once (`stamp`, 400 ms, scale 1.04 to 1 and opacity 0.6 to 1, motion-safe only), with vibration and chime after the first touch.

### Owner Sidebar

O-02 to O-16 on a laptop: a 264 px Batik Indigo column with the motif at 5 % opacity, the white wordmark, section labels in caption caps (Mist, 0.08em tracking), links in Mist that turn white on Logo Blue on hover, and the current page as a white 12 px pill with indigo text. The low-stock badge on Dasbor stays `danger` with a mono count. The owner's name and logout sit at the foot above a faint Mist rule. On a phone the sidebar becomes a 56 px indigo top bar (wordmark and logout) and the bottom tab bar stays white with the current tab in indigo. Tables, forms, charts and panels stay on the Blue-White Ground; every number in a table cell, stat card or chart axis is mono medium. O-01 is the white card on the indigo motif field, as S-01 is for the Counter.

### Queue Board

T-01 on the TV: the board ground (`board-bg`) with the board-scale motif behind the header and the Preparing numbers only (never behind the footer hint, and off on the empty screen). Numbers are mono bold at 112 px (Preparing, light blue on Board Tiles) and 150 px (Ready, amber in a 20 px panel with an amber edge); tiles have the 16 px key radius. A number entering Ready turns its tile amber with an indigo number for 5 s and is stamped once. The clock is mono medium; "+3 lagi" sets only the count in mono. Empty: the full lock-up at board scale (`BrandWordmark size="xl"`) on the plain ground, then "Belum ada pesanan".

### Order Tracker

Three steps (Diterima, Disiapkan, Siap diambil): 36 px circles with mono step numbers; done and current steps in Logo Blue, the Ready step in Amber Wash with an Amber Ink border. Row when there is room, stacked at large text.

### Logo

The round Logo Blue badge with the white 0}0 mark, then "binary" (mono light, 0.14em tracking) over "{brew}" (mono italic). Light theme uses indigo text on white grounds; dark theme white text on indigo. Never recolour the badge or place it on amber.

### Motion

Sheets slide in over 200 ms ease-out, fades take 150 ms, the PIN error shakes for 300 ms, press feedback is a 100 ms tint. Reduced motion swaps movement for a fade or a static state. The Ready stamp is the one authored moment.

## Do's and Don'ts

### Do:

- **Do** give indigo and blue whole regions, edge to edge, and keep content in white cards on the Blue-White Ground.
- **Do** set every number (prices, totals, quantities, times, table and order numbers) in Roboto Mono at medium weight (500) with tabular figures.
- **Do** make the order number the only headline on C-06 and change its state in place.
- **Do** keep the payment QR `ink` on white with its quiet zone.
- **Do** pair every status colour with text and an icon.
- **Do** use only the colour tokens in `src/app/globals.css`, and check new screens at 360 px with 200 % text and with axe.
- **Do** give each surface one indigo region and keep its working area light: the customer header band, the Counter header, the board ground, the owner sidebar.
- **Do** set only the figure in mono when a number sits inside a sentence ("Bayar • **Rp 39.900**", "Berlaku **10:00**"); `FigureText` does the split.

### Don't:

- **Don't** use amber for anything but an order's own moment, and never as text on white.
- **Don't** put the motif behind cards, body text, inputs or the QR, or on any field other than indigo or blue.
- **Don't** set sentences, labels or headings in monospace, or set mono numbers in bold (the cart count and the board numbers are the exceptions).
- **Don't** drift toward the café default (cream, brown, serif) or the code default (black, green mono).
- **Don't** add shadow steps or use shadow for emphasis; use an indigo field.
- **Don't** recolour, stretch or put the logo badge on amber.
