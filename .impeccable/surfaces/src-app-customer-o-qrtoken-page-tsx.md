---
version: 1
slug: "src-app-customer-o-qrtoken-page-tsx"
primary_target: "src/app/(customer)/o/[qrToken]/page.tsx"
related_targets: ["src/app/(customer)/s/[publicToken]/page.tsx"]
---

# Customer ordering (C-01 to C-08)

Scope: the customer phone flow at `/o/[qrToken]` (menu, options sheet, cart, suggestions) and `/s/[publicToken]` (payment, status, receipt), plus the C-08 edge states. Mode: Operate. Lead surface of the Binary Brew redesign; Counter, board and owner pages inherit this world.

Audience and job: a customer at a table, on their own phone, orders and pays by QRIS without an account, then waits for their number. Success: order placed in under a minute, the order number unmistakable. Must stay untouched: every behaviour, route, text in id.json, accessibility guarantees (axe, 360 px at 200 % text, keyboard flow). Must not feel generic SaaS or hacker/terminal, and must not be harder to use.

## Direction contract

THESIS: The logo's white line mark is a stamped motif on deep indigo fields, the way a batik cap repeats one motif across indigo cloth. Refuses the café default (cream, brown, serif) and the code default (black, green mono).

OWN-WORLD: Indigo (#1B2C6E) and logo blue (#3563C0) own whole regions: header band, category rail, cart bar, the C-06 number field. A faint repeat of the 0}0 mark is printed only inside indigo fields, never on content. Content sits on a cool off-white ground in white cards with soft blue-tinted edges. Numbers, prices, table and order numbers set in a light/medium monospace drawn from the logo; body in the system sans. One colour, one meaning: amber (#E9A23B) is reserved for the customer's own order (cart count, their number, their ready state). Raised from declined challengers: amber-only-for-your-order (orienteering), the order number as the only headline on C-06 (catalog sleeve), focus lifts and the rest recedes (title wall), status and numbers change in fixed cells in place (split-flap).

STORY: The customer sees the shop's identity at once, finds the menu by category, adds items with one tap, pays, and then sees one giant number on indigo that tells them everything.

FIRST VIEWPORT: C-01 at 390×844: indigo header band (wordmark with the round 0}0 mark, "MEJA 03" in mono, "Mau pesan apa hari ini?" in bold white) with the motif repeat; a logo-blue category rail of pill tabs (active pill white with indigo text); white item cards with a letter tile, name, description and mono price, 44 px round blue add button; sold-out cards dimmed with a mono "HABIS" tag; an indigo cart bar floating at the bottom with the amber count, "Lihat keranjang" and the mono total. The cart bar is the primary action.

FORM: Indigo Batik Cap, position 3 of the ordered grounded list (1 enamel cup, 2 blueprint, 3 batik cap, 4 queue ticket, 5 brace notation, 6 station board, 7 painted tin signs). seed:6ba1f9a25f04ed53. Signature move: the 0}0 motif printed in the indigo fields, and on C-06 the order number set huge in mono on indigo, changing state in place (paid, disiapkan, siap) with amber only at ready.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
