import { addDays } from "@/lib/time";

// O-02 dashboard (P3-03, FR-OW-06): the period picker, the busiest hours and
// the hours the chart shows. Pure, so the screen and the service share it.

export const dashboardPeriods = ["today", "7d", "30d"] as const;
export type DashboardPeriod = (typeof dashboardPeriods)[number];

// O-11 "Performa" (P3-04): the same periods, without "today".
export const recoPeriods = [
  "7d",
  "30d",
] as const satisfies readonly DashboardPeriod[];
export type RecoPeriod = (typeof recoPeriods)[number];

const periodDays: Record<DashboardPeriod, number> = {
  today: 1,
  "7d": 7,
  "30d": 30,
};

// Business dates, both ends included, ending on today's business date.
export function periodRange(
  period: DashboardPeriod,
  today: string,
): { from: string; to: string } {
  return { from: addDays(today, 1 - periodDays[period]), to: today };
}

// How many hours "Jam tersibuk" spans (Figma 18:124 "18.00–21.00").
export const PEAK_HOURS = 3;
// The chart always shows opening hours, 07.00–22.00 (one bar per hour that
// starts in it), and widens to any hour that had orders.
export const OPEN_HOURS = { first: 7, last: 21 };

export type HourCount = { hour: number; orders: number };

// The PEAK_HOURS consecutive hours (within one day, 0–23) with the most
// orders; the earliest wins a tie. Null when there are no orders.
export function peakWindow(
  hours: readonly HourCount[],
  width = PEAK_HOURS,
): { start: number; end: number; orders: number } | null {
  const byHour = new Array<number>(24).fill(0);
  for (const { hour, orders } of hours) byHour[hour] = orders;
  let best: { start: number; end: number; orders: number } | null = null;
  // A window can always slide forward to its first order without losing
  // any, so only windows starting on an hour with orders (capped at the
  // end of the day) count: never one that begins before the first sale.
  const starts = new Set<number>();
  for (let hour = 0; hour < 24; hour++) {
    if (byHour[hour]! > 0) starts.add(Math.min(hour, 24 - width));
  }
  for (const start of [...starts].sort((a, b) => a - b)) {
    const orders = byHour
      .slice(start, start + width)
      .reduce((sum, value) => sum + value, 0);
    if (orders > 0 && (best === null || orders > best.orders)) {
      best = { start, end: start + width, orders };
    }
  }
  return best;
}

// One entry per hour from the earlier of opening or the first order to the
// later of closing or the last order, zero where nothing was paid.
export function chartHours(hours: readonly HourCount[]): HourCount[] {
  const withOrders = hours.filter((entry) => entry.orders > 0);
  const first = Math.min(
    OPEN_HOURS.first,
    ...withOrders.map((entry) => entry.hour),
  );
  const last = Math.max(
    OPEN_HOURS.last,
    ...withOrders.map((entry) => entry.hour),
  );
  const byHour = new Map(hours.map((entry) => [entry.hour, entry.orders]));
  return Array.from({ length: last - first + 1 }, (_, index) => ({
    hour: first + index,
    orders: byHour.get(first + index) ?? 0,
  }));
}

// 18 → "18.00" (Design §9 times).
export const hourLabel = (hour: number) =>
  `${String(hour).padStart(2, "0")}.00`;

// A share in whole percent, half-up; null when there is no whole.
export function sharePercent(part: number, whole: number): number | null {
  if (whole === 0) return null;
  return Math.floor((part * 100) / whole + 0.5);
}
