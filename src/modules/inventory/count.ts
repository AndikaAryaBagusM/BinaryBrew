import type { MessageKey } from "@/i18n";

// Stock count (P3-02, FR-IV-07, FR-IV-08, Schema §5.6): the reasons a
// difference may have, and the O-10 variance report built from the latest
// counts. Pure, so the screens and the service share it.

// The stock_count_items.reason check (Schema §3.5).
export const countReasons = [
  "waste",
  "spillage",
  "counting_error",
  "staff_use",
  "other",
] as const;
export type CountReason = (typeof countReasons)[number];

export const countReasonLabel: Record<CountReason, MessageKey> = {
  waste: "owner.countReasonWaste",
  spillage: "owner.countReasonSpillage",
  counting_error: "owner.countReasonCountingError",
  staff_use: "owner.countReasonStaffUse",
  other: "owner.countReasonOther",
};

// How many of the latest counts O-10 compares.
export const VARIANCE_COUNTS = 4;

// One counted ingredient of one count; quantities in thousandths.
export type CountedItem = {
  countId: string;
  ingredientId: string;
  name: string;
  unit: string;
  systemMilli: number;
  countedMilli: number;
  reason: CountReason | null;
};

export type VarianceRow = {
  ingredientId: string;
  name: string;
  unit: string;
  // The latest count; null when this ingredient was not in it.
  latest: { varianceMilli: number; percent: number | null } | null;
  // Mean of the percentages over the counts that have one.
  averagePercent: number | null;
  // Per count, oldest first: the percentage, null when not counted or the
  // system stock was 0 or below (no percentage of nothing).
  trend: ({ varianceMilli: number; percent: number | null } | null)[];
  topReason: CountReason | null;
};

// Difference as a share of what the system expected; none at 0 or below.
export function variancePercent(
  systemMilli: number,
  countedMilli: number,
): number | null {
  if (systemMilli <= 0) return null;
  return ((countedMilli - systemMilli) / systemMilli) * 100;
}

// O-10: -8.333 → "−8,3%", 1.25 → "+1,3%", -0.004 → "−0,0%" (a loss too
// small to show, but not none), 0 → "0%"; one decimal, half-up away from
// zero (a true minus sign).
export function formatVariancePercent(percent: number): string {
  if (percent === 0) return "0%";
  const tenths = Math.round(Math.abs(percent) * 10);
  const text = `${Math.floor(tenths / 10)},${tenths % 10}%`;
  return percent < 0 ? `−${text}` : `+${text}`;
}

// Rows with a percentage in the latest count, then those counted without one
// (system stock 0 or below), then those the latest count skipped.
const tier = (row: VarianceRow) =>
  row.latest === null ? 2 : row.latest.percent === null ? 1 : 0;

// countIds: the compared counts, oldest first. Rows: largest loss in the
// latest count first; then those counted without a percentage, then those
// not in the latest count, each by name. The highlight is the ingredient with the largest average
// loss, if any lost stock on average.
export function varianceReport(
  countIds: readonly string[],
  items: readonly CountedItem[],
): { rows: VarianceRow[]; highlight: VarianceRow | null } {
  const latestId = countIds.at(-1);
  const byIngredient = new Map<string, CountedItem[]>();
  for (const item of items) {
    const list = byIngredient.get(item.ingredientId) ?? [];
    list.push(item);
    byIngredient.set(item.ingredientId, list);
  }

  const rows = [...byIngredient.values()].map((list): VarianceRow => {
    const first = list[0]!;
    const trend = countIds.map((countId) => {
      const item = list.find((entry) => entry.countId === countId);
      if (!item) return null;
      return {
        varianceMilli: item.countedMilli - item.systemMilli,
        percent: variancePercent(item.systemMilli, item.countedMilli),
      };
    });
    const percents = trend.flatMap((entry) =>
      entry?.percent != null ? [entry.percent] : [],
    );
    return {
      ingredientId: first.ingredientId,
      name: first.name,
      unit: first.unit,
      latest: latestId ? trend.at(-1)! : null,
      averagePercent:
        percents.length > 0
          ? percents.reduce((sum, value) => sum + value, 0) / percents.length
          : null,
      trend,
      topReason: topReason(countIds, list),
    };
  });

  rows.sort(
    (a, b) =>
      tier(a) - tier(b) ||
      (a.latest?.percent ?? 0) - (b.latest?.percent ?? 0) ||
      a.name.localeCompare(b.name, "id"),
  );

  const highlight = rows.reduce<VarianceRow | null>(
    (worst, row) =>
      row.averagePercent !== null &&
      row.averagePercent < 0 &&
      (worst === null || row.averagePercent < worst.averagePercent!)
        ? row
        : worst,
    null,
  );
  return { rows, highlight };
}

// The reason given most often; a tie goes to the more recent count.
function topReason(
  countIds: readonly string[],
  list: readonly CountedItem[],
): CountReason | null {
  const tally = new Map<CountReason, { n: number; last: number }>();
  for (const item of list) {
    if (!item.reason) continue;
    const order = countIds.indexOf(item.countId);
    const entry = tally.get(item.reason) ?? { n: 0, last: -1 };
    tally.set(item.reason, {
      n: entry.n + 1,
      last: Math.max(entry.last, order),
    });
  }
  let best: [CountReason, { n: number; last: number }] | null = null;
  for (const entry of tally) {
    if (
      !best ||
      entry[1].n > best[1].n ||
      (entry[1].n === best[1].n && entry[1].last > best[1].last)
    ) {
      best = entry;
    }
  }
  return best?.[0] ?? null;
}
