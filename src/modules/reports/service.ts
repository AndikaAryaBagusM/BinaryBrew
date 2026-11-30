import { type MessageKey, t } from "@/i18n";
import { toCsv } from "@/lib/csv";
import { AppError } from "@/lib/errors";
import { divideRoundHalfUp, marginPermille } from "@/lib/money";
import { addDays, businessDate, businessDayStart } from "@/lib/time";
import { requireRole, type SessionUser } from "@/modules/auth/service";
import {
  type AuditAction,
  type AuditLogEntry,
  auditActions,
  listAuditActors,
  searchAuditLog,
} from "@/modules/audit/service";
import {
  getItemCatalog,
  getItemCosts,
  getOwnerMenu,
} from "@/modules/menu/service";
import {
  getFirstSaleDate,
  getSalesByItem,
  getSalesOverview,
} from "@/modules/orders/service";
import { getManualConfirmationCount } from "@/modules/payments/service";
import {
  getAcceptance,
  getPerformance,
  getRuleSummary,
  type ItemPerformance,
  type RuleSummary,
} from "@/modules/recommendations/service";
import {
  getRecoSettings,
  getSettings,
  type RecoSettings,
} from "@/modules/settings/service";
import {
  type HppItemRow,
  type HppSummary,
  hppRows,
  hppSummary,
  monthRange,
  reportMonths,
  type SalesRow,
  type SalesTotals,
  salesRows,
} from "./hpp";
import {
  chartHours,
  type DashboardPeriod,
  type HourCount,
  peakWindow,
  periodRange,
  type RecoPeriod,
  sharePercent,
} from "./dashboard";

// Owner reports (Tech §6 Reports). P2-06: O-09 HPP and margin.

export type HppReport = {
  thresholdPct: number;
  summary: HppSummary;
  // Active items, current recipe and average costs (FR-HP-01, 02).
  items: HppItemRow[];
  // Sales in one month of business dates, from paid, not voided orders and
  // the unit_cogs stored at payment (FR-HP-03, 04).
  period: {
    month: string; // "YYYY-MM"
    months: string[]; // newest first
    rows: SalesRow[];
    totals: SalesTotals;
  };
};

export async function getHppReport(
  actor: SessionUser | null,
  { month, now = new Date() }: { month?: string; now?: Date } = {},
): Promise<HppReport> {
  requireRole(actor, ["owner"]);
  const settings = await getSettings([
    "low_margin_threshold_pct",
    "business_day_cutoff",
  ]);
  const current = businessDate(now, settings.business_day_cutoff).slice(0, 7);
  const months = reportMonths(current, await getFirstSaleDate());
  const chosen = month ?? current;
  if (!months.includes(chosen)) {
    throw new AppError("VALIDATION_FAILED", { details: { fields: ["month"] } });
  }

  const catalog = await getItemCatalog();
  const active = catalog.filter((item) => item.isActive);
  const [costs, sales] = await Promise.all([
    getItemCosts(active.map((item) => item.id)),
    getSalesByItem(monthRange(chosen)),
  ]);
  const items = hppRows(active, costs, settings.low_margin_threshold_pct);
  return {
    thresholdPct: settings.low_margin_threshold_pct,
    summary: hppSummary(items),
    items,
    period: {
      month: chosen,
      months,
      ...salesRows(sales, new Map(catalog.map((item) => [item.id, item.name]))),
    },
  };
}

const NOTE: Record<HppItemRow["status"], MessageKey | null> = {
  complete: null,
  incomplete: "owner.hppIncomplete",
  no_recipe: "owner.hppNoRecipe",
};

// "Unduh CSV": both tables, plain numbers (margin % with a dot, one
// decimal), a UTF-8 byte order mark so spreadsheet apps read the names right.
export async function getHppReportCsv(
  actor: SessionUser | null,
  options: { month?: string; now?: Date } = {},
): Promise<{ filename: string; body: string }> {
  const report = await getHppReport(actor, options);
  const pct = (permille: number | null) =>
    permille === null ? null : (permille / 10).toFixed(1);
  const rows: (string | number | null)[][] = [
    [
      t("owner.colItem"),
      t("owner.colPrice"),
      t("owner.hpp"),
      t("owner.margin"),
      t("owner.colMarginPct"),
      t("owner.colNote"),
    ],
    ...report.items.map((item) => [
      item.name,
      item.price,
      item.hpp,
      item.margin,
      pct(item.marginPermille),
      [
        item.lowMargin ? t("owner.hppLowMargin") : null,
        NOTE[item.status] ? t(NOTE[item.status]!) : null,
      ]
        .filter(Boolean)
        .join("; ") || null,
    ]),
    [],
    [t("owner.hppSalesCsvTitle", { month: report.period.month })],
    [
      t("owner.colItem"),
      t("owner.colSold"),
      t("owner.colRevenue"),
      t("owner.hpp"),
      t("owner.margin"),
      t("owner.colMarginPct"),
      t("owner.colUncosted"),
    ],
    ...[
      ...report.period.rows,
      { ...report.period.totals, name: t("owner.hppSalesTotal") },
    ].map((row) => [
      row.name,
      row.quantity,
      row.revenue,
      row.cogs,
      row.margin,
      pct(row.marginPermille),
      row.uncostedQuantity,
    ]),
  ];
  return {
    filename: `hpp-margin-${report.period.month}.csv`,
    body: `﻿${toCsv(rows)}\r\n`,
  };
}

// --- Owner dashboard (P3-03, FR-OW-06; O-02, Figma 18:124) ---

export type Dashboard = {
  period: DashboardPeriod;
  range: { from: string; to: string };
  // Seeded or imported history is part of these numbers ("Data contoh").
  seeded: boolean;
  sales: { orders: number; revenue: number; average: number | null };
  selfOrder: { orders: number; percent: number | null; targetPct: number };
  peak: { start: number; end: number; orders: number; percent: number } | null;
  bestSeller: { name: string; quantity: number } | null;
  perHour: HourCount[];
  recommendations: {
    shown: number;
    accepted: number;
    percent: number | null;
    revenue: number;
  };
  manualConfirmations: number;
};

// PRD §9 success metric: orders placed via self-order.
export const SELF_ORDER_TARGET_PCT = 60;

// The period's paid, not voided orders (docs/05 §6 reference queries), the
// suggestions shown in it and the manual confirmations. Business dates end
// on today's; plain reads, never cached.
export async function getDashboard(
  actor: SessionUser | null,
  { period, now = new Date() }: { period: DashboardPeriod; now?: Date },
): Promise<Dashboard> {
  requireRole(actor, ["owner"]);
  const { business_day_cutoff: cutoff } = await getSettings([
    "business_day_cutoff",
  ]);
  const range = periodRange(period, businessDate(now, cutoff));
  const [sales, acceptance, manualConfirmations] = await Promise.all([
    getSalesOverview(range),
    getAcceptance({
      start: businessDayStart(range.from, cutoff),
      end: businessDayStart(addDays(range.to, 1), cutoff),
    }),
    getManualConfirmationCount(range),
  ]);
  const peak = peakWindow(sales.perHour);
  return {
    period,
    range,
    seeded: sales.seeded,
    sales: {
      orders: sales.orders,
      revenue: sales.revenue,
      average:
        sales.orders > 0
          ? divideRoundHalfUp(sales.revenue, sales.orders)
          : null,
    },
    selfOrder: {
      orders: sales.selfOrder,
      percent: sharePercent(sales.selfOrder, sales.orders),
      targetPct: SELF_ORDER_TARGET_PCT,
    },
    peak: peak && {
      ...peak,
      percent: sharePercent(peak.orders, sales.orders)!,
    },
    bestSeller: sales.bestSeller && {
      name: sales.bestSeller.name,
      quantity: sales.bestSeller.quantity,
    },
    perHour: chartHours(sales.perHour),
    recommendations: {
      ...acceptance,
      percent: sharePercent(acceptance.accepted, acceptance.shown),
    },
    manualConfirmations,
  };
}

export type RecommendationReport = {
  period: RecoPeriod;
  range: { from: string; to: string };
  settings: RecoSettings;
  rules: RuleSummary;
  performance: (ItemPerformance & { percent: number | null })[];
  // "Menu yang dipromosikan": active items, promoted first, in menu order.
  // Margin in tenths of a percent, only with a complete recipe.
  items: {
    id: string;
    name: string;
    isPromoted: boolean;
    marginPermille: number | null;
  }[];
};

// O-11 Rekomendasi (P3-04, FR-RC-08): settings, the latest run and the
// active rules, and how each suggested item did in the period (whole
// business days ending today). Plain reads, never cached.
export async function getRecommendationReport(
  actor: SessionUser | null,
  { period, now = new Date() }: { period: RecoPeriod; now?: Date },
): Promise<RecommendationReport> {
  requireRole(actor, ["owner"]);
  const [settings, { business_day_cutoff: cutoff }] = await Promise.all([
    getRecoSettings(),
    getSettings(["business_day_cutoff"]),
  ]);
  const range = periodRange(period, businessDate(now, cutoff));
  const [rules, performance, menu] = await Promise.all([
    getRuleSummary(),
    getPerformance({
      start: businessDayStart(range.from, cutoff),
      end: businessDayStart(addDays(range.to, 1), cutoff),
    }),
    getOwnerMenu(actor),
  ]);
  const items = menu.items
    .filter((item) => item.isActive)
    .map((item) => ({
      id: item.id,
      name: item.name,
      isPromoted: item.isPromoted,
      marginPermille:
        item.cost.status === "complete" && item.cost.hpp !== null
          ? marginPermille(item.price, item.cost.hpp)
          : null,
    }));
  return {
    period,
    range,
    settings,
    rules,
    performance: performance.map((row) => ({
      ...row,
      percent: sharePercent(row.accepted, row.shown),
    })),
    items: [
      ...items.filter((item) => item.isPromoted),
      ...items.filter((item) => !item.isPromoted),
    ],
  };
}

export type AuditLogReport = {
  date: string;
  today: string;
  entries: AuditLogEntry[];
  total: number;
  // The `before` for "Muat lagi", or null on the last page.
  nextBefore: number | null;
  actors: { id: string; name: string }[];
  actions: readonly AuditAction[];
};

// O-15 Log audit (P3-05, FR-OW-07): one business day, newest first, 50 at a
// time, optionally one actor ("system" for the worker and webhooks) and one
// action. A later day than today is refused.
export async function getAuditLogReport(
  actor: SessionUser | null,
  input: {
    date?: string;
    actor?: string;
    action?: AuditAction;
    before?: number;
  },
  { now = new Date() }: { now?: Date } = {},
): Promise<AuditLogReport> {
  requireRole(actor, ["owner"]);
  const { business_day_cutoff: cutoff } = await getSettings([
    "business_day_cutoff",
  ]);
  const today = businessDate(now, cutoff);
  const date = input.date ?? today;
  if (date > today) {
    throw new AppError("VALIDATION_FAILED", { details: { fields: ["date"] } });
  }
  const filter = {
    from: businessDayStart(date, cutoff),
    to: businessDayStart(addDays(date, 1), cutoff),
    actorUserId: input.actor === "system" ? null : input.actor,
    action: input.action,
  };
  const [{ entries, total, more }, actors] = await Promise.all([
    searchAuditLog(filter, { beforeId: input.before }),
    listAuditActors(),
  ]);
  return {
    date,
    today,
    entries,
    total,
    nextBefore: more ? entries.at(-1)!.id : null,
    actors,
    actions: auditActions,
  };
}
