# Scripts

Command-line jobs that run beside the app. Each one loads `.env` and uses the
same modules as the app (`src/modules/*/service.ts`).

| Command                                                      | Script                           |
| ------------------------------------------------------------ | -------------------------------- |
| `npm run worker`                                             | `worker.ts`                      |
| `npm run seed:orders -- [--replace] [--end-date=YYYY-MM-DD]` | `generate-seed-orders.ts`        |
| `npm run import:orders -- <file.csv> [--dry-run]`            | `import-orders-csv.ts`           |
| `npm run reco:setup`, `reco:run`, `test:reco`                | `reco.ts` (runs `jobs/apriori/`) |

## Demo order history: `seed:orders`

Creates about 1,650 paid orders over 60 business days, so the Apriori job
(P1-15) has data with known answers (FR-RC-07, docs/06 §7). The volume, day
factors, daily spread and opening hours follow the shop's own POS export for
March 2026 (876 orders; docs/01 §12). The menu, baskets and planted rules are
still made up: that export has no item lines. The generator is
`src/modules/orders/seed-generator.ts`. It is pure and deterministic: the same
seed and end date always give the same orders. Every parameter is listed below,
so the course report can state exactly how the data was made.

Run `npm run db:seed` first: the orders use the seeded menu, the "Meja 1" to
"Meja 6" QR codes and the two staff users.

- **Days:** the 60 business days ending on `--end-date` (default: yesterday's
  business day). The end date must be before today's business day, so no live
  order shares a seeded day.
- **Refuses to run twice.** `--replace` deletes the earlier seeded orders and
  their payments first, then makes them again. Imported and real orders are
  never touched.
- **Costs, not stock.** Each line's `unit_cogs` is the item's HPP from its
  current recipe and average costs (null without a recipe), for the O-09
  period table; stock is never deducted. Orders seeded before P2-06 have no
  `unit_cogs`: run `npm run seed:orders -- --replace` to fill them.
  `import:orders` fills `unit_cogs` the same way.

### Parameters

| Parameter                       | Value                    | Meaning                                                                                |
| ------------------------------- | ------------------------ | -------------------------------------------------------------------------------------- |
| Random seed                     | 241                      | See "Why seed 241" below                                                               |
| Days                            | 60                       |                                                                                        |
| Orders per day                  | 28.3                     | Base rate; March 2026 averaged 28.3 orders a day                                       |
| Weekday factor / weekend factor | 0.95 / 1.12              | Saturday and Sunday are busier (March: 26.9 vs 31.7 orders a day)                      |
| Daily jitter                    | ± 50 %                   | Uniform, per day; March ranged from 13 to 46 orders a day                              |
| Opening hours                   | 10.00–23.00 Asia/Jakarta | Hour weights below                                                                     |
| Self-order share                | 70 %                     | On a random "Meja" QR code; the rest are Counter walk-ins taken by a random staff user |
| Second item chance              | 36 %                     | An unrelated second item, by popularity                                                |
| Third item chance               | 12 %                     | After a second item                                                                    |
| Quantity per line               | 1: 85 %, 2: 12 %, 3: 3 % |                                                                                        |

Hour weights (share of a day's orders in each hour):

| Hour   | 10  | 11  | 12  | 13  | 14  | 15  | 16  | 17  | 18  | 19  | 20  | 21  | 22  |
| ------ | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Weight | 10  | 33  | 36  | 47  | 65  | 61  | 58  | 62  | 96  | 126 | 159 | 118 | 5   |

The weights are the March 2026 order counts per hour. 18.00–22.00 carries
499 of 876, 57 % of the orders; 20.00 is the busiest hour.

Item popularity (weight of being the first item ordered, and of being picked
as an unrelated second or third item):

| Item                | Weight | Item           | Weight |
| ------------------- | ------ | -------------- | ------ |
| Kopi Susu Gula Aren | 22     | Croissant      | 6      |
| Americano           | 12     | Kentang Goreng | 5      |
| Latte               | 12     | Sandwich Ayam  | 5      |
| Es Teh Lemon        | 12     | Affogato       | 4      |
| Matcha Latte        | 8      | Brownie        | 4      |
| Es Cokelat          | 7      | Roti Bakar     | 3      |

### Planted rules

After the basket is drawn, each planted rule adds its consequent with the add
chance when the antecedent is in the basket and the consequent is not. The
consequent can also land in the basket by itself, so the add chance is a bit
below the target confidence.

| Rule                            | Target confidence | Add chance |
| ------------------------------- | ----------------- | ---------- |
| Kopi Susu Gula Aren → Croissant | 0.35              | 0.32       |
| Americano → Brownie             | 0.25              | 0.23       |
| Es Teh Lemon → Kentang Goreng   | 0.30              | 0.27       |
| Latte → Roti Bakar              | 0.20              | 0.185      |

Roti Bakar is the least popular item and is flagged "promoted" by `db:seed`,
so the demo can show the owner's boost lifting an under-sold item.

### Why seed 241

Any seed gives confidences near the targets; seed 241 was picked by trying
seeds 1 to 300 and keeping the one whose sample lands closest for both test end
dates (largest deviation 0.004). It replaced seed 81 when the volume and hours
moved to the March 2026 shape, which put seed 81 0.020 off. Baskets are drawn
from their own random stream, separate from dates and times, so the planted
confidences barely move with the end date. With the end date 2026-10-31 the
run prints:

| Rule                            | Confidence | Support | Lift |
| ------------------------------- | ---------- | ------- | ---- |
| Kopi Susu Gula Aren → Croissant | 0.348      | 0.098   | 2.14 |
| Americano → Brownie             | 0.248      | 0.046   | 2.58 |
| Es Teh Lemon → Kentang Goreng   | 0.299      | 0.046   | 2.31 |
| Latte → Roti Bakar              | 0.203      | 0.038   | 2.42 |

That run has 1,639 orders (14 to 46 a day), 1.62 distinct items per order and
56.1 % of the orders between 18.00 and 22.00. P1-15 accepts each rule within ± 0.07 of its
target with lift above 1.05.

### What is written

- `orders`: status `completed`, `is_seed = true`, `client_session = 'seed'`,
  idempotency key `seed:<n>`. The order was made 2 minutes before payment;
  preparing starts 20–120 s after payment, ready 3–7 min later (3–10 min in
  the evening rush), collected 30–300 s after that.
- Prices are the current menu prices with the current tax and service charge
  settings (`priceOrder`). No modifiers: Apriori ignores them.
- Queue numbers run from 1 each business day in payment order, through
  `queue_counters` like real payments.
- `payments`: one paid `qris_dynamic` payment per order with provider `seed`.

## Old POS history: `import:orders`

Imports order history exported from the old POS as CSV. The format and rules
are in docs/02 §10 ("Order history import"). The whole file is checked first:
if any row is wrong, the script lists every problem with its line number and
imports nothing. `--dry-run` only checks the file and says how many orders it
would import. An `order_ref` imported before is skipped, so the same file can be
imported again after rows are added.
