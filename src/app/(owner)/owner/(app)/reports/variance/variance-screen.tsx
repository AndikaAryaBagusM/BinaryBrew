"use client";

import { useQuery } from "@tanstack/react-query";
import { ClipboardList, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { t } from "@/i18n";
import { api, type Json } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatQuantityDelta } from "@/lib/quantity";
import {
  countReasonLabel,
  formatVariancePercent,
  VARIANCE_COUNTS,
} from "@/modules/inventory/count";
import type { StockVariance } from "@/modules/inventory/service";
import { VARIANCE_QUERY } from "../../owner-queries";
import {
  PageBody,
  PageHead,
  TableCard,
  tdClass,
  thClass,
  useSignedOutGuard,
} from "../../owner-ui";

export type StockVarianceData = Json<StockVariance>;
type Row = StockVarianceData["rows"][number];
type Point = Row["trend"][number];

// O-10 Stock variance (Figma 20:2085, FR-IV-08): the latest counts side by
// side, the system stock (what sales and recipes left) against what was on
// the shelf. Largest loss in the latest count first; the ingredient with the
// largest average loss is highlighted and named above the table.
export function VarianceScreen({ initial }: { initial: StockVarianceData }) {
  const signedOut = useSignedOutGuard();
  const { data } = useQuery({
    queryKey: VARIANCE_QUERY,
    queryFn: async () => {
      const result = await api<StockVarianceData>(
        "/api/owner/reports/stock-variance",
      );
      if (signedOut(result)) return initial;
      if (!result.ok) throw new Error(result.error.message);
      return result.data;
    },
    initialData: initial,
  });
  const n = data.counts.length || VARIANCE_COUNTS;
  const highlight = data.rows.find(
    (row) => row.ingredientId === data.highlight,
  );

  return (
    <PageBody>
      <PageHead
        title={t("owner.varianceTitle")}
        subtitle={t("owner.varianceSubtitle", { n })}
      />
      {data.rows.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-owner-body text-ink-muted">
            {t("owner.varianceEmpty")}
          </p>
          <Link
            href="/owner/stock-count"
            className="focus-ring inline-flex h-11 items-center gap-2 rounded-control bg-brand px-4 text-label text-on-brand"
          >
            <ClipboardList aria-hidden="true" size={18} />
            {t("owner.varianceStart")}
          </Link>
        </div>
      ) : (
        <>
          {highlight && highlight.averagePercent !== null && (
            <div className="flex gap-3 rounded-card bg-status-waiting-bg p-4 text-status-waiting-fg">
              <TriangleAlert
                aria-hidden="true"
                size={20}
                className="mt-0.5 shrink-0"
              />
              <div className="flex flex-col gap-1">
                <p className="text-label text-ink">
                  {t("owner.varianceHighlightTitle", { name: highlight.name })}
                </p>
                <p className="text-caption text-ink-muted">
                  {highlight.topReason
                    ? t("owner.varianceHighlightBody", {
                        percent: formatVariancePercent(
                          highlight.averagePercent,
                        ),
                        reason: t(
                          countReasonLabel[highlight.topReason],
                        ).toLowerCase(),
                      })
                    : t("owner.varianceHighlightBodyNoReason", {
                        percent: formatVariancePercent(
                          highlight.averagePercent,
                        ),
                      })}
                </p>
              </div>
            </div>
          )}

          <TableCard label={t("owner.varianceTitle")} minWidth="min-w-240">
            <thead>
              <tr>
                <th scope="col" className={thClass}>
                  {t("owner.colIngredient")}
                </th>
                <th scope="col" className={`${thClass} w-36 text-right`}>
                  {t("owner.colLatestCount")}
                </th>
                <th scope="col" className={`${thClass} w-24 text-right`}>
                  {t("owner.colPercent")}
                </th>
                <th scope="col" className={`${thClass} w-40 text-right`}>
                  {t("owner.colAverageCounts", { n })}
                </th>
                <th scope="col" className={`${thClass} w-48`}>
                  {t("owner.colTrend", { n })}
                </th>
                <th scope="col" className={`${thClass} w-44`}>
                  {t("owner.colTopReason")}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr
                  key={row.ingredientId}
                  className={cn(
                    row.ingredientId === data.highlight &&
                      "bg-status-waiting-bg",
                  )}
                >
                  <th
                    scope="row"
                    className={`${tdClass} text-left font-semibold`}
                  >
                    {row.name}
                  </th>
                  <td
                    className={`${tdClass} text-right whitespace-nowrap font-mono font-medium`}
                  >
                    {row.latest
                      ? quantityText(row.latest.varianceMilli, row.unit)
                      : "—"}
                  </td>
                  <td
                    className={`${tdClass} text-right whitespace-nowrap font-mono font-medium`}
                  >
                    {row.latest?.percent != null
                      ? formatVariancePercent(row.latest.percent)
                      : "—"}
                  </td>
                  <td
                    className={`${tdClass} text-right whitespace-nowrap font-mono font-medium`}
                  >
                    {row.averagePercent !== null
                      ? formatVariancePercent(row.averagePercent)
                      : "—"}
                  </td>
                  <td className={tdClass}>
                    <Trend row={row} />
                  </td>
                  <td className={tdClass}>
                    {row.topReason ? t(countReasonLabel[row.topReason]) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableCard>
        </>
      )}
    </PageBody>
  );
}

// "−150 ml", "+20 pcs", "0 ml".
function quantityText(milli: number, unit: string) {
  return `${formatQuantityDelta(milli)} ${unit}`;
}

// One bar per count, oldest first, as tall as its share of the largest
// percentage in the row; a flat line for no difference, no percentage or
// not counted. Read out as the list of values.
function Trend({ row }: { row: Row }) {
  const largest = Math.max(
    ...row.trend.map((point) => Math.abs(point?.percent ?? 0)),
  );
  const spoken = row.trend.map((point: Point) =>
    point === null
      ? t("owner.varianceNotCounted")
      : point.percent !== null
        ? formatVariancePercent(point.percent)
        : quantityText(point.varianceMilli, row.unit),
  );
  return (
    <div
      role="img"
      aria-label={t("owner.varianceTrend", {
        name: row.name,
        values: spoken.join(", "),
      })}
      className="flex h-8 items-end gap-1"
    >
      {row.trend.map((point, index) => {
        const share =
          largest > 0 && point?.percent ? Math.abs(point.percent) / largest : 0;
        return (
          <span
            key={index}
            className={cn(
              "w-5 rounded-sm",
              share > 0 ? "bg-brand" : "bg-border-strong",
            )}
            style={{ height: share > 0 ? `${Math.max(share * 100, 15)}%` : 2 }}
          />
        );
      })}
    </div>
  );
}
