"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Banknote,
  Clock,
  Flame,
  Info,
  type LucideIcon,
  PackagePlus,
  QrCode,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { type ReactNode, useId, useState } from "react";
import { SelectField } from "@/components/field";
import { FigureText } from "@/components/figure-text";
import { type MessageKey, t } from "@/i18n";
import { api, type Json } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatRupiah, formatRupiahShort } from "@/lib/money";
import { formatQuantity, toMilli } from "@/lib/quantity";
import { formatDay } from "@/lib/time";
import {
  type DashboardPeriod,
  dashboardPeriods,
  hourLabel,
} from "@/modules/reports/dashboard";
import type { Dashboard } from "@/modules/reports/service";
import { statusChip } from "../ingredients/labels";
import { type LowStockData, useLowStock } from "../owner-queries";
import { PageBody, PageHead, Tag, useSignedOutGuard } from "../owner-ui";

export type DashboardData = Json<Dashboard>;

const DASHBOARD_QUERY = ["owner", "dashboard"] as const;

const periodLabel: Record<DashboardPeriod, MessageKey> = {
  today: "owner.periodToday",
  "7d": "owner.period7d",
  "30d": "owner.period30d",
};
// "Penjualan hari ini", "12 terjual 7 hari terakhir".
const periodIn: Record<DashboardPeriod, MessageKey> = {
  today: "owner.periodInToday",
  "7d": "owner.periodIn7d",
  "30d": "owner.periodIn30d",
};

// O-02 Dasbor (Figma 18:124, 18:502 on a phone; FR-OW-06): four numbers for
// the period, orders per hour with the busiest hours shaded, low stock and
// recommendation acceptance. The period's numbers refresh every minute and
// when the tab comes back; low stock also follows the owner stream (P2-07).
export function DashboardScreen({
  initial,
  lowStock,
}: {
  initial: DashboardData;
  lowStock: LowStockData;
}) {
  const signedOut = useSignedOutGuard();
  const [period, setPeriod] = useState<DashboardPeriod>(initial.period);
  const { data = initial } = useQuery({
    queryKey: [...DASHBOARD_QUERY, period],
    queryFn: async () => {
      const result = await api<DashboardData>(
        `/api/owner/dashboard?period=${period}`,
      );
      if (signedOut(result)) return initial;
      if (!result.ok) throw new Error(result.error.message);
      return result.data;
    },
    initialData: period === initial.period ? initial : undefined,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
  const within = t(periodIn[data.period]);
  const none = t("owner.statNoOrders");

  return (
    <PageBody>
      <PageHead
        title={t("owner.navDashboard")}
        subtitle={t("owner.dashboardSubtitle", {
          date: formatDay(data.range.to),
        })}
      >
        <SelectField
          label={t("owner.dashboardPeriod")}
          className="w-full sm:w-56"
          value={period}
          onChange={(event) => setPeriod(event.target.value as DashboardPeriod)}
          options={dashboardPeriods.map((value) => ({
            value,
            label: t(periodLabel[value]),
          }))}
        />
      </PageHead>
      {data.seeded && (
        <p className="flex flex-wrap items-center gap-2 text-caption text-ink-muted">
          <Tag tone="info">{t("owner.seedData")}</Tag>
          {t("owner.seedDataHelp")}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Stat
          icon={Banknote}
          label={t("owner.statSales", { period: within })}
          value={formatRupiah(data.sales.revenue)}
          short={formatRupiahShort(data.sales.revenue)}
          line={
            data.sales.average === null ? (
              none
            ) : (
              <FigureText
                id="owner.statSalesLine"
                figure={["n", "average"]}
                params={{
                  n: data.sales.orders,
                  average: formatRupiah(data.sales.average),
                }}
              />
            )
          }
        />
        <Stat
          icon={QrCode}
          label={t("owner.statSelfOrder")}
          value={
            data.selfOrder.percent === null ? "—" : `${data.selfOrder.percent}%`
          }
          line={
            data.selfOrder.percent === null ? (
              none
            ) : (
              <FigureText
                id="owner.statSelfOrderLine"
                figure={["a", "n", "target"]}
                params={{
                  a: data.selfOrder.orders,
                  n: data.sales.orders,
                  target: data.selfOrder.targetPct,
                }}
              />
            )
          }
        />
        <Stat
          icon={Clock}
          label={t("owner.statPeak")}
          long
          value={
            data.peak
              ? `${hourLabel(data.peak.start)}–${hourLabel(data.peak.end)}`
              : "—"
          }
          line={
            data.peak ? (
              <FigureText
                id="owner.statPeakLine"
                figure={["n", "percent"]}
                params={{
                  n: data.peak.orders,
                  percent: data.peak.percent,
                }}
              />
            ) : (
              none
            )
          }
        />
        <Stat
          icon={Flame}
          label={t("owner.statBestSeller")}
          value={data.bestSeller?.name ?? "—"}
          figure={false}
          line={
            data.bestSeller ? (
              <FigureText
                id="owner.statBestSellerLine"
                figure="n"
                params={{
                  n: data.bestSeller.quantity,
                  period: within,
                }}
              />
            ) : (
              none
            )
          }
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <OrdersPerHour data={data} />
        <div className="flex flex-col gap-4">
          <LowStockCard initial={lowStock} />
          <RecommendationCard data={data} />
        </div>
      </div>

      {data.manualConfirmations > 0 && (
        <div className="flex gap-3 rounded-card bg-info-soft p-4 text-info">
          <Info aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
          <div className="flex flex-col gap-1">
            <p className="text-label text-ink">
              {t("owner.manualTitle", {
                n: data.manualConfirmations,
                period: within,
              })}
            </p>
            <p className="text-caption text-ink-muted">
              {t("owner.manualBody")}{" "}
              <Link
                href="/owner/audit?action=payment.manual_confirm"
                className="focus-ring font-medium text-brand underline"
              >
                {t("owner.manualAuditLink")}
              </Link>
            </p>
          </div>
        </div>
      )}
    </PageBody>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  short,
  line,
  figure = true,
  long = false,
}: {
  icon: LucideIcon;
  figure?: boolean; // false for a name (Menu terlaris): mono is for numbers
  long?: boolean; // a figure too wide for a phone card at h1 (the peak range)
  label: string;
  value: string;
  short?: string; // below the sm breakpoint
  line: ReactNode;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="flex min-w-0 flex-col gap-1.5 rounded-card bg-surface p-4 lg:p-5"
    >
      <h2
        id={id}
        className="flex items-center gap-2 text-caption font-medium text-ink"
      >
        <Icon aria-hidden="true" size={18} className="shrink-0" />
        {label}
      </h2>
      <p
        className={cn(
          "text-h1 break-words text-ink lg:text-owner-stat",
          figure && "font-mono font-medium",
          long && "max-sm:text-h2",
        )}
      >
        {short && short !== value ? (
          <>
            <span className="sm:hidden">{short}</span>
            <span className="max-sm:hidden">{value}</span>
          </>
        ) : (
          value
        )}
      </p>
      <p className="text-caption text-ink-muted">{line}</p>
    </section>
  );
}

function Card({
  id,
  icon: Icon,
  title,
  subtitle,
  children,
  className,
}: {
  id: string;
  icon?: LucideIcon;
  title: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "flex flex-col gap-3 rounded-card bg-surface p-5",
        className,
      )}
    >
      <div>
        <h2 id={id} className="flex items-center gap-2 text-h2 text-ink">
          {Icon && <Icon aria-hidden="true" size={22} />}
          {title}
        </h2>
        {subtitle && <p className="text-caption text-ink-muted">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

// Bars per hour paid, the busiest hours shaded and labelled. The numbers
// are also in a table for screen readers; the bars are hidden from them.
function OrdersPerHour({ data }: { data: DashboardData }) {
  const hours = data.perHour;
  const largest = Math.max(1, ...hours.map((entry) => entry.orders));
  const step = Math.max(1, Math.ceil(largest / 3));
  const top = step * 3;
  const ticks = [3, 2, 1, 0].map((n) => n * step);
  const inPeak = (hour: number) =>
    data.peak !== null && hour >= data.peak.start && hour < data.peak.end;
  const first = hours[0]!.hour;
  // The busy hours as columns of the chart, for one shaded band.
  const shaded = hours.flatMap((entry, index) =>
    inPeak(entry.hour) ? [index] : [],
  );
  const band =
    shaded.length > 0 ? { from: shaded[0]!, count: shaded.length } : null;
  const last = hours.at(-1)!.hour;
  const subtitle = t("owner.chartSubtitle", {
    period: t(periodLabel[data.period]),
    from: hourLabel(first),
    to: hourLabel(last + 1),
  });

  return (
    <Card
      id="orders-per-hour"
      title={t("owner.chartTitle")}
      subtitle={subtitle}
    >
      {data.sales.orders === 0 ? (
        <p className="text-owner-body text-ink-muted">
          {t("owner.chartEmpty")}
        </p>
      ) : (
        <>
          <div aria-hidden="true" className="flex gap-2">
            <div className="flex h-64 flex-col justify-between pt-11 pb-6 text-right text-caption text-ink-muted font-mono font-medium">
              {ticks.map((tick) => (
                <span key={tick} className="-translate-y-1/2 leading-none">
                  {tick}
                </span>
              ))}
            </div>
            <div className="relative h-64 min-w-0 flex-1">
              {band && (
                <div
                  className="absolute top-0 bottom-6 flex justify-center bg-select pt-1"
                  style={{
                    left: `calc((100% + 0.25rem) * ${band.from} / ${hours.length})`,
                    width: `calc((100% + 0.25rem) * ${band.count} / ${hours.length} - 0.25rem)`,
                  }}
                >
                  <span className="text-caption whitespace-nowrap text-ink">
                    {t("owner.chartPeak")}
                  </span>
                </div>
              )}
              <div className="absolute inset-x-0 top-11 bottom-6 flex flex-col justify-between">
                {ticks.map((tick) => (
                  <div key={tick} className="border-t border-line" />
                ))}
              </div>
              <div className="absolute inset-0 flex gap-1">
                {hours.map((entry) => (
                  <div
                    key={entry.hour}
                    className="flex min-w-0 flex-1 flex-col items-center"
                  >
                    <div className="flex w-full flex-1 flex-col justify-end pt-11">
                      {entry.orders > 0 && (
                        <>
                          {inPeak(entry.hour) && (
                            <span className="pb-0.5 text-center text-caption font-medium text-ink font-mono">
                              {entry.orders}
                            </span>
                          )}
                          <div
                            className="mx-auto w-4/5 shrink-0 rounded-t-sm bg-brand"
                            style={{
                              height: `${(entry.orders / top) * 100}%`,
                            }}
                          />
                        </>
                      )}
                    </div>
                    <span className="h-6 pt-1.5 text-caption leading-none text-ink-muted font-mono font-medium">
                      {(entry.hour - first) % 3 === 0
                        ? String(entry.hour).padStart(2, "0")
                        : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <table className="sr-only">
            <caption>{`${t("owner.chartTitle")}, ${subtitle}`}</caption>
            <thead>
              <tr>
                <th scope="col">{t("owner.chartHour")}</th>
                <th scope="col">{t("owner.chartOrders")}</th>
              </tr>
            </thead>
            <tbody>
              {hours.map((entry) => (
                <tr key={entry.hour}>
                  <th scope="row">
                    {`${hourLabel(entry.hour)}–${hourLabel(entry.hour + 1)}`}
                    {inPeak(entry.hour) ? ` (${t("owner.chartPeak")})` : ""}
                  </th>
                  <td>{entry.orders}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Card>
  );
}

function RecommendationCard({ data }: { data: DashboardData }) {
  const reco = data.recommendations;
  return (
    <Card id="reco-accepted" icon={Sparkles} title={t("owner.recoTitle")}>
      {reco.percent === null ? (
        <p className="text-owner-body text-ink-muted">{t("owner.recoNone")}</p>
      ) : (
        <>
          <p className="text-display-m text-ink font-mono font-medium">
            {reco.percent}%
          </p>
          <p className="text-owner-body text-ink-muted">
            {
              <FigureText
                id="owner.recoLine"
                figure={["a", "n", "revenue"]}
                params={{
                  a: reco.accepted,
                  n: reco.shown,
                  revenue: formatRupiah(reco.revenue),
                }}
              />
            }
          </p>
        </>
      )}
    </Card>
  );
}

// "Stok menipis" (P2-07, Figma 18:502): every active ingredient at or below
// its minimum, worst first. It shares its query with the nav badge, which
// the owner stream refreshes when a sale makes an ingredient low.
function LowStockCard({ initial }: { initial: LowStockData }) {
  const { data } = useLowStock(initial);
  const items = (data ?? initial).items;
  return (
    <Card id="low-stock" icon={TriangleAlert} title={t("owner.lowStock")}>
      {items.length === 0 ? (
        <p className="text-owner-body text-ink-muted">
          {t("owner.lowStockNone")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => {
            const amount = (decimal: string) =>
              `${formatQuantity(toMilli(decimal))} ${item.unit}`;
            const chip = statusChip[item.status];
            return (
              <li key={item.id} className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-owner-body font-semibold text-ink">
                    {item.name}
                  </p>
                  <p className="text-caption text-ink-muted">
                    {item.status === "minus" ? (
                      <FigureText
                        id="owner.lowStockCheck"
                        figure="stock"
                        params={{
                          stock: amount(item.stockQty),
                        }}
                      />
                    ) : (
                      <FigureText
                        id="owner.lowStockLine"
                        figure={["stock", "min"]}
                        params={{
                          stock: amount(item.stockQty),
                          min: amount(item.minStockQty),
                        }}
                      />
                    )}
                  </p>
                </div>
                <Tag tone={chip.tone}>{t(chip.label)}</Tag>
              </li>
            );
          })}
        </ul>
      )}
      <Link
        href="/owner/restock"
        className="focus-ring mt-1 inline-flex h-12 items-center justify-center gap-2 rounded-full border-[1.5px] border-border-strong bg-surface px-5 text-label text-brand active:bg-surface-sunken"
      >
        <PackagePlus aria-hidden="true" size={20} />
        {t("owner.lowStockRestock")}
      </Link>
    </Card>
  );
}
