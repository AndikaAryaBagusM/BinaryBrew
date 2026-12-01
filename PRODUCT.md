# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Customers** at a small Indonesian coffee shop, seated or standing, on their own phone (often mid-range Android, mobile data or shop Wi-Fi). They scan a table or entrance QR code, order and pay by QRIS without an account, then wait for their number. Addressed as "kamu".
- **Counter staff and baristas** on one landscape tablet (1280×800, touch, busy hands, noise). Staff take walk-in orders (POS), confirm payments, move orders through Mulai → Siap → Diambil, mark items sold out and record restocks. Baristas see only the kitchen display (S-10).
- **The owner** on a laptop (and sometimes the tablet): menu, recipes, ingredients, stock counts, voids and refunds, users and devices, QR codes, settings, reports and recommendations. Addressed as "Anda".
- **Everyone in the shop** reads the TV queue board (T-01, 1920×1080) from a distance to see when their number is ready.

## Product Purpose

Binary Brew replaces the shop's old POS (D1) with one local-first web app: QR self-ordering with QRIS payment, a counter POS and queue, a TV board, recipe-based stock deduction with HPP (cost of goods), and Apriori-based "often ordered together" recommendations. Success means orders flow from phone to counter to pickup without paper, stock and margins are known, and the owner runs a full week without opening the database.

## Positioning

A coffee shop run on its own small, honest software: recommendations come from the shop's own order history (Apriori rules, owner promotion, margin awareness), not a marketplace; stock and HPP come from real recipes. The shop's identity is "binary {brew}": coffee made by people who write code.

## Operating Context

- Customer flow C-01 menu → C-02 options → C-03 cart → C-04 suggestions → C-05 QRIS payment (countdown) → C-06 live status → C-07 receipt; C-08 edge states (invalid QR, ordering closed, sold out, price changed, payment expired).
- Counter S-01 PIN sign-in, S-02 POS + live queue (chime, 3-minute auto-lock), S-03 options, S-04 QRIS charge, S-06 order detail and void, S-07 manual payment, S-08 availability, S-09 restock, S-10 kitchen display.
- Owner O-01 login through O-16 (dashboard, menu, modifiers, ingredients and suppliers, restock, stock count, HPP and variance reports, recommendations, orders and refunds, users and devices, settings, audit log, QR codes).
- TV board T-01: "Sedang disiapkan" and "Siap diambil" numbers, readable from across the room.
- Runs on a laptop in the shop over LAN (local-first, no offline mode, D6, D8).

## Capabilities and Constraints

- Next.js App Router, TypeScript, Tailwind with design tokens in `src/app/globals.css`; all UI text in `src/i18n/id.json` (Indonesian); docs in English.
- Prices, totals and stock are computed on the server; money is integer rupiah.
- No customer personal data (D19): order number only.
- System font stack for text; the logo's monospace (Roboto Mono) is bundled and served by the app itself, so nothing is downloaded from the internet and it works on the LAN (decided in redesign R-01).
- Mobile-first customer pages (360 px and up), tablet Counter (touch targets ≥ 56 px), TV board, laptop owner pages.
- All existing behaviour, copy, routes and tests are product truth; a redesign changes the look, not what the app does.

## Brand Commitments

- Name: **Binary Brew**, written in the logo as "binary {brew}".
- Logo (binding, provided 2026-12-01 as a photo, `C:\Users\andik\Downloads\WhatsApp Image 2026-12-01 at 20.10.11.jpeg`): a solid royal-blue circle with white line art: a "0}0" mark (two zeros joined by a curly brace), "binary" in a light monospace and "{brew}" in italic monospace inside braces. The owner asked for the app to be redesigned with this logo as its theme. To be redrawn as SVG and approved by the owner before it ships.
- Voice: friendly Indonesian, "kamu" for customers, "Anda" for the owner; short, plain sentences.

## Evidence on Hand

- Seeded demo menu (about 12 items, letter tiles instead of photos, DQ2), seeded order history (flagged as seeded), real Apriori output from that history.
- No menu photography, testimonials or real sales figures; do not invent them.

## Product Principles

1. The order number is the customer's only identity; it must be unmistakable on every screen that shows it.
2. Speed at the counter beats decoration: one tap per step, readable at arm's length.
3. Honest numbers: prices, stock, HPP and recommendation figures always come from the server and real data.
4. The shop's character ("binary {brew}") lives in precise details, never at the cost of clarity.

## Accessibility & Inclusion

WCAG 2.1 AA (docs/04 §10), enforced by axe e2e checks on every surface; customer screens fit 360 px at 200 % text; touch targets ≥ 44 px (customer) and ≥ 56 px (Counter); `lang="id"`; status never by colour alone; reduced motion respected. The 3-minute auto-lock and the payment countdown are intentional time limits.
