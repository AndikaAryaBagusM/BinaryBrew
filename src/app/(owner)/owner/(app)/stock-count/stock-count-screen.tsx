"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Info, KeyRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/button";
import { Modal } from "@/components/modal";
import { PinPad } from "@/components/pin-pad";
import { t } from "@/i18n";
import { api, type ApiResult, type Json } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import {
  formatQuantity,
  formatQuantityDelta,
  fromMilli,
  parseQuantityInput,
  toMilli,
} from "@/lib/quantity";
import { formatDate } from "@/lib/time";
import {
  type CountReason,
  countReasonLabel,
  countReasons,
} from "@/modules/inventory/count";
import type { StockCountSheet } from "@/modules/inventory/service";
import {
  INGREDIENTS_QUERY,
  LOW_STOCK_QUERY,
  STOCK_COUNT_QUERY,
  VARIANCE_QUERY,
} from "../owner-queries";
import {
  Notice,
  PageBody,
  PageHead,
  tdClass,
  thClass,
  useSignedOutGuard,
} from "../owner-ui";

export type StockCountSheetData = Json<StockCountSheet>;

type Entry = { counted: string; reason: CountReason | "" };

const cellInput =
  "focus-ring h-10 w-full rounded-control border bg-surface px-3 text-owner-body text-ink";
const border = (invalid: boolean) =>
  invalid ? "border-2 border-danger" : "border-border-strong";
// From md up a table (Figma 20:1304); below it each ingredient is a small
// card: name and system stock, the count, then the difference and reason.
const cell = cn(tdClass, "max-md:h-auto max-md:border-0 max-md:p-0");
const phoneLabel = "text-caption text-ink-muted md:hidden";

// O-08 Stock count (Figma 20:1304, FR-IV-07, Schema §5.6): the owner types
// what is on the shelf; a blank row is not counted and keeps its stock.
// Every difference needs a reason, and the save asks for the owner's PIN.
// The system numbers stay as loaded while counting (no refetch on focus);
// if a sale or restock moved one meanwhile, the save is refused, the
// numbers reload and what was typed stays.
export function StockCountScreen({
  initial,
}: {
  initial: StockCountSheetData;
}) {
  const queryClient = useQueryClient();
  const signedOut = useSignedOutGuard();
  const [entries, setEntries] = useState<Map<string, Entry>>(new Map());
  const [pinOpen, setPinOpen] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  // The save button is at the bottom of a long list; the outcome is said at
  // the top, so bring it into view.
  const messages = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (failure || saved) {
      messages.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [failure, saved]);

  const { data } = useQuery({
    queryKey: STOCK_COUNT_QUERY,
    queryFn: async () => {
      const result = await api<StockCountSheetData>("/api/owner/stock-counts");
      if (signedOut(result)) return initial;
      if (!result.ok) throw new Error(result.error.message);
      return result.data;
    },
    initialData: initial,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const rows = data.ingredients.map((ingredient) => {
    const entry = entries.get(ingredient.id) ?? { counted: "", reason: "" };
    const systemMilli = toMilli(ingredient.stockQty);
    const blank = entry.counted.trim() === "";
    const countedMilli = blank ? null : parseQuantityInput(entry.counted);
    const differenceMilli =
      countedMilli === null ? null : countedMilli - systemMilli;
    return {
      ingredient,
      entry,
      systemMilli,
      countedMilli,
      invalid: !blank && countedMilli === null,
      differenceMilli,
      needsReason:
        differenceMilli !== null && differenceMilli !== 0 && !entry.reason,
    };
  });
  const counted = rows.filter((row) => row.countedMilli !== null);
  const differences = counted.filter((row) => row.differenceMilli !== 0);
  const explained = differences.filter((row) => !row.needsReason);
  const invalid = rows.some((row) => row.invalid);
  const ready =
    counted.length > 0 && !invalid && explained.length === differences.length;

  function update(id: string, patch: Partial<Entry>) {
    setSaved(null);
    setEntries((current) => {
      const next = new Map(current);
      next.set(id, {
        ...(current.get(id) ?? { counted: "", reason: "" }),
        ...patch,
      });
      return next;
    });
  }

  const body = {
    rows: counted.map((row) => ({
      ingredientId: row.ingredient.id,
      systemQty: row.ingredient.stockQty,
      countedQty: fromMilli(row.countedMilli!),
      reason: row.differenceMilli === 0 ? null : row.entry.reason || null,
    })),
  };

  async function onSaved(result: { counted: number; adjusted: number }) {
    setPinOpen(false);
    setFailure(null);
    setEntries(new Map());
    setSaved(t("owner.countSaved", { n: result.counted, m: result.adjusted }));
    await Promise.all(
      [
        STOCK_COUNT_QUERY,
        VARIANCE_QUERY,
        INGREDIENTS_QUERY,
        LOW_STOCK_QUERY,
      ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );
  }

  async function onRefused(message: string, stockChanged: boolean) {
    setPinOpen(false);
    setFailure(message);
    if (stockChanged) {
      await queryClient.refetchQueries({ queryKey: STOCK_COUNT_QUERY });
    }
  }

  const subtitle = data.lastCountedAt
    ? t("owner.countSubtitleLast", {
        date: formatDate(new Date(data.lastCountedAt)),
      })
    : t("owner.countSubtitle");

  return (
    <PageBody>
      <PageHead title={t("owner.countTitle")} subtitle={subtitle} />
      {data.ingredients.length === 0 ? (
        <p className="text-owner-body text-ink-muted">
          {t("owner.countEmpty")}
        </p>
      ) : (
        <>
          <div className="flex gap-3 rounded-card bg-info-soft p-4 text-info">
            <Info aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
            <div className="flex flex-col gap-1">
              <p className="text-label text-ink">{t("owner.countInfoTitle")}</p>
              <p className="text-caption text-ink-muted">
                {t("owner.countInfoBody")}
              </p>
            </div>
          </div>
          <div ref={messages} className="flex flex-col gap-5 empty:hidden">
            {failure && <Notice tone="danger">{failure}</Notice>}
            {saved && (
              <Notice tone="success">
                {saved}{" "}
                <Link
                  href="/owner/reports/variance"
                  className="focus-ring rounded-sm underline"
                >
                  {t("owner.countSeeReport")}
                </Link>
              </Notice>
            )}
          </div>

          <div className="rounded-card border border-line bg-surface md:overflow-x-auto">
            <table className="w-full border-collapse text-left text-owner-body text-ink max-md:block md:min-w-200 md:table-fixed">
              <caption className="sr-only">{t("owner.countTitle")}</caption>
              <thead className="max-md:hidden">
                <tr>
                  <th scope="col" className={thClass}>
                    {t("owner.colIngredient")}
                  </th>
                  <th scope="col" className={`${thClass} w-36 text-right`}>
                    {t("owner.colSystemStock")}
                  </th>
                  <th scope="col" className={`${thClass} w-44`}>
                    {t("owner.colCountedStock")}
                  </th>
                  <th scope="col" className={`${thClass} w-32 text-right`}>
                    {t("owner.colDifference")}
                  </th>
                  <th scope="col" className={`${thClass} w-72`}>
                    {t("owner.colReason")}
                  </th>
                </tr>
              </thead>
              <tbody className="max-md:block">
                {rows.map((row) => {
                  const { ingredient } = row;
                  const errorId = `count-${ingredient.id}-error`;
                  const reasonErrorId = `count-${ingredient.id}-reason-error`;
                  return (
                    <tr
                      key={ingredient.id}
                      className={cn(
                        "max-md:grid max-md:grid-cols-[1fr_auto] max-md:items-center max-md:gap-x-3 max-md:gap-y-2 max-md:border-t max-md:border-line max-md:p-4 max-md:first:border-t-0",
                        row.needsReason && "bg-danger-soft",
                      )}
                    >
                      <th
                        scope="row"
                        className={cn(cell, "text-left font-semibold")}
                      >
                        {ingredient.name}
                      </th>
                      <td
                        className={cn(
                          cell,
                          "text-right whitespace-nowrap text-ink-muted",
                        )}
                      >
                        <span className={phoneLabel}>
                          {t("owner.colSystemStock")}{" "}
                        </span>
                        <span className="font-mono font-medium">
                          {formatQuantity(row.systemMilli)}
                        </span>{" "}
                        {ingredient.unit}
                      </td>
                      <td className={cn(cell, "py-2 max-md:col-span-2")}>
                        <div className="relative">
                          <input
                            aria-label={t("owner.countField", {
                              field: t("owner.colCountedStock"),
                              name: ingredient.name,
                            })}
                            aria-invalid={row.invalid || undefined}
                            aria-describedby={row.invalid ? errorId : undefined}
                            inputMode="decimal"
                            autoComplete="off"
                            value={row.entry.counted}
                            onChange={(event) =>
                              update(ingredient.id, {
                                counted: event.target.value,
                              })
                            }
                            className={cn(
                              cellInput,
                              "pr-12 font-mono",
                              border(row.invalid),
                            )}
                          />
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-caption text-ink-muted"
                          >
                            {ingredient.unit}
                          </span>
                        </div>
                        {row.invalid && (
                          <p
                            id={errorId}
                            className="mt-1 text-caption text-danger"
                          >
                            {t("owner.quantityInvalid")}
                          </p>
                        )}
                      </td>
                      <td
                        className={cn(
                          cell,
                          "text-right whitespace-nowrap max-md:col-span-2 max-md:text-left",
                          row.differenceMilli === null && "max-md:hidden",
                          row.differenceMilli === null ||
                            row.differenceMilli === 0
                            ? "text-ink-muted"
                            : row.differenceMilli < 0
                              ? "text-danger"
                              : "text-info",
                        )}
                      >
                        <span className={phoneLabel}>
                          {t("owner.colDifference")}{" "}
                        </span>
                        {row.differenceMilli === null ? (
                          "—"
                        ) : row.differenceMilli === 0 ? (
                          <span className="font-mono font-medium">0</span>
                        ) : (
                          <>
                            <span className="font-mono font-medium">
                              {formatQuantityDelta(row.differenceMilli)}
                            </span>{" "}
                            {ingredient.unit}
                          </>
                        )}
                      </td>
                      <td
                        className={cn(
                          cell,
                          "py-2 max-md:col-span-2",
                          !row.differenceMilli && "max-md:hidden",
                        )}
                      >
                        {row.differenceMilli === null ||
                        row.differenceMilli === 0 ? (
                          <span className="text-ink-muted">—</span>
                        ) : (
                          <>
                            <select
                              aria-label={t("owner.countField", {
                                field: t("owner.colReason"),
                                name: ingredient.name,
                              })}
                              aria-invalid={row.needsReason || undefined}
                              aria-describedby={
                                row.needsReason ? reasonErrorId : undefined
                              }
                              value={row.entry.reason}
                              onChange={(event) =>
                                update(ingredient.id, {
                                  reason: event.target.value as
                                    CountReason | "",
                                })
                              }
                              className={cn(
                                cellInput,
                                "cursor-pointer",
                                border(row.needsReason),
                              )}
                            >
                              <option value="">
                                {t("owner.countPickReason")}
                              </option>
                              {countReasons.map((reason) => (
                                <option key={reason} value={reason}>
                                  {t(countReasonLabel[reason])}
                                </option>
                              ))}
                            </select>
                            {row.needsReason && (
                              <p
                                id={reasonErrorId}
                                className="mt-1 text-caption text-danger"
                              >
                                {t("owner.countReasonMissing")}
                              </p>
                            )}
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <p
              aria-live="polite"
              className={cn(
                "flex-1 basis-60 text-owner-body font-medium",
                differences.length > explained.length
                  ? "text-danger"
                  : "text-ink-muted",
              )}
            >
              {counted.length === 0
                ? t("owner.countNothing")
                : differences.length === 0
                  ? t("owner.countNoDifference", { n: counted.length })
                  : t("owner.countProgress", {
                      done: explained.length,
                      total: differences.length,
                    })}
            </p>
            <Button
              disabled={!ready}
              icon={<KeyRound aria-hidden="true" />}
              onClick={() => {
                setFailure(null);
                setSaved(null);
                setPinOpen(true);
              }}
            >
              {t("owner.countSave")}
            </Button>
          </div>
        </>
      )}
      {pinOpen && (
        <CountPin
          body={body}
          summary={t("owner.countPinSummary", {
            n: counted.length,
            m: differences.length,
          })}
          onSaved={(result) => void onSaved(result)}
          onRefused={(message, changed) => void onRefused(message, changed)}
          onClose={() => setPinOpen(false)}
        />
      )}
    </PageBody>
  );
}

// A wrong PIN (401) or a spent elevation (403) is said on the PIN pad; only
// a session that ended goes back to O-01.
const sessionEnded = (result: ApiResult<unknown>) =>
  !result.ok &&
  (result.error.code === "UNAUTHENTICATED" ||
    result.error.code === "FORBIDDEN");

function CountPin({
  body,
  summary,
  onSaved,
  onRefused,
  onClose,
}: {
  body: { rows: unknown[] };
  summary: string;
  onSaved: (result: { counted: number; adjusted: number }) => void;
  onRefused: (message: string, stockChanged: boolean) => void;
  onClose: () => void;
}) {
  const signedOut = useSignedOutGuard();
  const [message, setMessage] = useState<string | null>(null);

  async function check(pin: string) {
    setMessage(null);
    const elevated = await api<{ elevationId: string }>("/api/auth/elevate", {
      method: "POST",
      body: { pin, scope: "stock_adjustment" },
    });
    if (!elevated.ok) {
      if (sessionEnded(elevated) && signedOut(elevated)) return;
      return setMessage(elevated.error.message);
    }
    const result = await api<{ counted: number; adjusted: number }>(
      "/api/owner/stock-counts",
      {
        method: "POST",
        body: { ...body, elevationId: elevated.data.elevationId },
      },
    );
    if (result.ok) return onSaved(result.data);
    if (sessionEnded(result) && signedOut(result)) return;
    if (result.error.code === "ELEVATION_REQUIRED") {
      return setMessage(result.error.message);
    }
    onRefused(result.error.message, result.error.code === "STOCK_CHANGED");
  }

  return (
    <Modal
      title={t("owner.countPinTitle")}
      description={summary}
      width="w-120"
      onClose={onClose}
    >
      <div className="flex flex-col items-center gap-4 px-6 pt-4 pb-6">
        <PinPad
          onComplete={(pin) => void check(pin)}
          error={message !== null}
          message={message ?? undefined}
        />
        <Button variant="ghost" onClick={onClose}>
          {t("counter.back")}
        </Button>
      </div>
    </Modal>
  );
}
