"use client";

import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Fragment, useState } from "react";
import { Button } from "@/components/button";
import { SelectField, TextField } from "@/components/field";
import { t } from "@/i18n";
import { api, type Json } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/time";
import type { AuditLogEntry } from "@/modules/audit/service";
import type { AuditLogReport } from "@/modules/reports/service";
import {
  Notice,
  PageBody,
  PageHead,
  TableCard,
  tdClass,
  thClass,
  useSignedOutGuard,
} from "../owner-ui";

export type AuditData = Json<AuditLogReport>;
type Entry = Json<AuditLogEntry>;

const AUDIT_QUERY = ["owner", "audit-logs"] as const;
const SYSTEM = "system";

// Entities shown as an order number (Figma "Pesanan #016").
const ORDER_TYPES = new Set(["order", "payment", "refund"]);

// O-15 (FR-OW-07): one business day, filtered by actor and action, newest
// first; "Muat lagi" adds the next 50. A row opens to show its metadata.
// Read only: the log cannot be changed (BR-10).
export function AuditScreen({
  initial,
  initialAction,
}: {
  initial: AuditData;
  initialAction: string;
}) {
  const signedOut = useSignedOutGuard();
  const [date, setDate] = useState(initial.date);
  const [actor, setActor] = useState("");
  const [action, setAction] = useState(initialAction);
  const [open, setOpen] = useState<number | null>(null);

  const isInitial =
    date === initial.date && actor === "" && action === initialAction;
  const query = useInfiniteQuery({
    queryKey: [...AUDIT_QUERY, date, actor, action],
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams({ date });
      if (actor) params.set("actor", actor);
      if (action) params.set("action", action);
      if (pageParam !== null) params.set("before", String(pageParam));
      const result = await api<AuditData>(`/api/owner/audit-logs?${params}`);
      if (signedOut(result)) return initial;
      if (!result.ok) throw new Error(result.error.message);
      return result.data;
    },
    initialPageParam: null as number | null,
    getNextPageParam: (last) => last.nextBefore,
    initialData: isInitial
      ? { pages: [initial], pageParams: [null] }
      : undefined,
    placeholderData: keepPreviousData,
  });

  const pages = query.data?.pages ?? [initial];
  const first = pages[0]!;
  const entries = pages.flatMap((page) => page.entries);
  const today = first.today;

  const actorOptions = [
    { value: "", label: t("owner.auditAllActors") },
    ...first.actors.map((user) => ({ value: user.id, label: user.name })),
    { value: SYSTEM, label: t("owner.auditSystem") },
  ];
  const actionOptions = [
    { value: "", label: t("owner.auditAllActions") },
    ...first.actions.map((value) => ({ value, label: value })),
  ];

  return (
    <PageBody>
      <PageHead
        title={t("owner.auditTitle")}
        subtitle={t("owner.auditSubtitle")}
      />
      <div className="flex flex-wrap gap-3">
        <TextField
          label={t("owner.auditDate")}
          type="date"
          className="w-full sm:w-52"
          value={date}
          max={today}
          onChange={(event) => {
            if (event.target.value) setDate(event.target.value);
          }}
        />
        <SelectField
          label={t("owner.auditActor")}
          className="w-full sm:w-60"
          value={actor}
          options={actorOptions}
          onChange={(event) => setActor(event.target.value)}
        />
        <SelectField
          label={t("owner.auditAction")}
          className="w-full sm:w-72"
          value={action}
          options={actionOptions}
          onChange={(event) => setAction(event.target.value)}
        />
      </div>
      {query.isError && <Notice tone="danger">{t("error.generic")}</Notice>}

      <TableCard label={t("owner.auditTitle")} minWidth="min-w-240">
        <thead>
          <tr>
            <th scope="col" className={`${thClass} w-20`}>
              {t("owner.auditColTime")}
            </th>
            <th scope="col" className={`${thClass} w-56`}>
              {t("owner.auditColActor")}
            </th>
            <th scope="col" className={`${thClass} w-36`}>
              {t("owner.auditColDevice")}
            </th>
            <th scope="col" className={`${thClass} w-56`}>
              {t("owner.auditColAction")}
            </th>
            <th scope="col" className={`${thClass} w-40`}>
              {t("owner.auditColObject")}
            </th>
            <th scope="col" className={thClass}>
              {t("owner.auditColReason")}
            </th>
            <th scope="col" className={`${thClass} w-14`}>
              <span className="sr-only">{t("owner.auditMetadata")}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.length === 0 && (
            <tr>
              <td colSpan={7} className={`${tdClass} text-ink-muted`}>
                {t("owner.auditEmpty")}
              </td>
            </tr>
          )}
          {entries.map((entry) => (
            <AuditRow
              key={entry.id}
              entry={entry}
              open={open === entry.id}
              onToggle={() => setOpen(open === entry.id ? null : entry.id)}
            />
          ))}
        </tbody>
      </TableCard>

      <div className="flex flex-wrap items-center gap-3">
        <p aria-live="polite" className="flex-1 text-caption text-ink-muted">
          {t("owner.auditCount", { shown: entries.length, total: first.total })}
        </p>
        {query.hasNextPage && (
          <Button
            variant="secondary"
            loading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            {t("owner.auditLoadMore")}
          </Button>
        )}
      </div>
    </PageBody>
  );
}

function AuditRow({
  entry,
  open,
  onToggle,
}: {
  entry: Entry;
  open: boolean;
  onToggle: () => void;
}) {
  const time = formatTime(new Date(entry.at));
  const detailsId = `audit-${entry.id}`;
  const rowClass = open ? "bg-select" : undefined;
  return (
    <Fragment>
      <tr className={rowClass}>
        <td
          className={cn(tdClass, "font-mono font-medium")}
          suppressHydrationWarning
        >
          {time}
        </td>
        <th scope="row" className={cn(tdClass, "font-semibold")}>
          {actorLabel(entry)}
        </th>
        <td className={tdClass}>{entry.deviceName ?? "—"}</td>
        <td className={cn(tdClass, "font-mono text-caption break-all")}>
          {entry.action}
        </td>
        <td className={cn(tdClass, "break-words")}>{objectLabel(entry)}</td>
        <td className={cn(tdClass, "py-3 break-words")}>
          {entry.reason ?? ""}
        </td>
        <td className={cn(tdClass, "text-right")}>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={detailsId}
            aria-label={t("owner.auditShowMetadata", {
              time,
              action: entry.action,
            })}
            onClick={onToggle}
            className="focus-ring inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-ink active:bg-surface-sunken"
          >
            {open ? (
              <ChevronDown aria-hidden="true" size={20} />
            ) : (
              <ChevronRight aria-hidden="true" size={20} />
            )}
          </button>
        </td>
      </tr>
      <tr id={detailsId} hidden={!open} className={rowClass}>
        <td colSpan={7} className="px-4 pb-4 sm:pl-24">
          <p className="mb-2 text-caption text-ink-muted">
            {t("owner.auditMetadata")}
          </p>
          <pre className="overflow-x-auto rounded-card border border-line bg-surface p-4 font-mono text-caption whitespace-pre-wrap text-ink">
            {JSON.stringify(entry.metadata, null, 2)}
          </pre>
        </td>
      </tr>
    </Fragment>
  );
}

function actorLabel(entry: Entry): string {
  const name = entry.actorName ?? t("owner.auditSystem");
  return entry.approvedByName
    ? t("owner.auditApprovedBy", { name, owner: entry.approvedByName })
    : name;
}

function objectLabel(entry: Entry): string {
  if (!entry.entity) return "—";
  const { type, name } = entry.entity;
  if (name === null) return type;
  return ORDER_TYPES.has(type)
    ? t("owner.auditOrder", { n: name.padStart(3, "0") })
    : name;
}
