"use client";

import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Check,
  CircleCheck,
  Info,
  type LucideIcon,
  RefreshCw,
  TriangleAlert,
  XCircle,
} from "lucide-react";
import { type FormEvent, type ReactNode, useId, useState } from "react";
import { Button } from "@/components/button";
import { SelectField, TextField } from "@/components/field";
import { Switch } from "@/components/switch";
import { type MessageKey, t } from "@/i18n";
import { api, type Json } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatPermille, formatRupiah } from "@/lib/money";
import { formatDecimal, parseDecimalInput } from "@/lib/number";
import { formatDate, formatTime } from "@/lib/time";
import type { ManualRun } from "@/modules/recommendations/service";
import { type RecoPeriod, recoPeriods } from "@/modules/reports/dashboard";
import type { RecommendationReport } from "@/modules/reports/service";
import { settingDefinitions } from "@/modules/settings/definitions";
import type { RecoSettingKey } from "@/modules/settings/schemas";
import { MENU_QUERY } from "../owner-queries";
import {
  Notice,
  PageBody,
  PageHead,
  TableCard,
  Tag,
  tdClass,
  thClass,
  useSignedOutGuard,
} from "../owner-ui";

export type RecommendationData = Json<RecommendationReport>;
type RecoSettingsData = RecommendationData["settings"];

const RECO_QUERY = ["owner", "recommendations"] as const;

const periodLabel: Record<RecoPeriod, MessageKey> = {
  "7d": "owner.period7d",
  "30d": "owner.period30d",
};
const perfTitle: Record<RecoPeriod, MessageKey> = {
  "7d": "owner.recoPerf7d",
  "30d": "owner.recoPerf30d",
};

const when = (iso: string) => {
  const at = new Date(iso);
  return `${formatDate(at)} ${formatTime(at)}`;
};

// O-11 Rekomendasi (Figma 22:1500; FR-RC-08, FR-RC-09): the latest Apriori
// run, the settings, the promoted items, the strongest active rules and how
// each suggested item did. "Hitung ulang sekarang" runs the job and waits.
export function RecommendationScreen({
  initial,
}: {
  initial: RecommendationData;
}) {
  const signedOut = useSignedOutGuard();
  const queryClient = useQueryClient();
  const [period, setPeriod] = useState<RecoPeriod>(initial.period);
  const [running, setRunning] = useState(false);
  const [runNotice, setRunNotice] = useState<{
    tone: "success" | "danger";
    text: string;
  } | null>(null);
  const { data = initial } = useQuery({
    queryKey: [...RECO_QUERY, period],
    queryFn: async () => {
      const result = await api<RecommendationData>(
        `/api/owner/recommendations?period=${period}`,
      );
      if (signedOut(result)) return initial;
      if (!result.ok) throw new Error(result.error.message);
      return result.data;
    },
    initialData: period === initial.period ? initial : undefined,
    placeholderData: keepPreviousData,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: RECO_QUERY });

  async function recalculate() {
    setRunning(true);
    setRunNotice(null);
    const result = await api<ManualRun>("/api/owner/recommendations/run", {
      method: "POST",
    });
    if (signedOut(result)) return;
    setRunning(false);
    if (!result.ok) {
      setRunNotice({ tone: "danger", text: result.error.message });
      return;
    }
    const run = result.data;
    const min = data.settings.reco_min_orders;
    setRunNotice(
      run.status === "succeeded"
        ? {
            tone: "success",
            text: t("owner.recoRunDone", { rules: run.rules, n: run.baskets }),
          }
        : {
            tone: "danger",
            text:
              run.status === "skipped_insufficient_data"
                ? t("owner.recoRunDoneSkipped", { n: run.baskets, min })
                : run.status === "already_running"
                  ? t("owner.recoRunBusy")
                  : t("owner.recoRunDoneFailed"),
          },
    );
    await refresh();
  }

  return (
    <PageBody>
      <PageHead
        title={t("owner.recoPageTitle")}
        subtitle={t("owner.recoPageSubtitle")}
      >
        <Button
          variant="secondary"
          loading={running}
          onClick={recalculate}
          icon={<RefreshCw aria-hidden="true" />}
        >
          {t("owner.recoRecalculate")}
        </Button>
      </PageHead>

      <RunBanner data={data} />
      {runNotice && <Notice tone={runNotice.tone}>{runNotice.text}</Notice>}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <SettingsCard initial={data.settings} />
          <PromotedCard items={data.items} onChanged={refresh} />
        </div>
        {/* On a phone the rules and performance come first. */}
        <div className="flex min-w-0 flex-col gap-5 max-lg:order-first">
          <RulesTable data={data} />
          <Performance data={data} period={period} onPeriod={setPeriod} />
        </div>
      </div>
    </PageBody>
  );
}

// The latest run in one line: green when its rules are in use, amber when
// there was too little data, red when it failed.
function RunBanner({ data }: { data: RecommendationData }) {
  const run = data.rules.lastRun;
  const min = data.settings.reco_min_orders;
  let tone: "success" | "warning" | "danger" | "info" = "info";
  let text: string;
  if (!run) {
    text = t("owner.recoRunNever");
  } else if (run.status === "running") {
    text = t("owner.recoRunRunning", { when: when(run.startedAt) });
  } else if (run.status === "failed") {
    tone = "danger";
    text = t("owner.recoRunFailed", { when: when(run.startedAt) });
  } else if (run.status === "skipped_insufficient_data") {
    tone = "warning";
    text = t("owner.recoRunSkipped", {
      when: when(run.startedAt),
      n: run.baskets ?? 0,
      min,
    });
  } else {
    tone = "success";
    // A run without a basket count (written by hand) skips those parts.
    const { baskets } = run;
    const seeded = run.seeded ?? 0;
    text = [
      t("owner.recoRunLast", { when: when(run.startedAt) }),
      ...(baskets === null
        ? []
        : [
            seeded === 0
              ? t("owner.recoRunBaskets", { n: baskets })
              : seeded >= baskets
                ? t("owner.recoRunBasketsSeed", { n: baskets })
                : t("owner.recoRunBasketsSomeSeed", { n: baskets, seeded }),
          ]),
      t("owner.recoRunRules", { n: data.rules.activeRules }),
      ...(baskets !== null && baskets >= min
        ? [t("owner.recoRunMinMet", { min })]
        : []),
    ].join(" · ");
  }
  const look: Record<typeof tone, [string, LucideIcon]> = {
    success: ["bg-success-soft text-success", CircleCheck],
    warning: ["bg-status-waiting-bg text-status-waiting-fg", TriangleAlert],
    danger: ["bg-danger-soft text-danger", XCircle],
    info: ["bg-info-soft text-info", Info],
  };
  const [colours, Icon] = look[tone];
  return (
    <p
      role="status"
      className={cn(
        "flex items-start gap-3 rounded-card px-4 py-3.5 text-owner-body font-medium",
        colours,
      )}
    >
      <Icon aria-hidden="true" size={22} className="shrink-0" />
      <span>{text}</span>
    </p>
  );
}

type Field = {
  key: RecoSettingKey;
  label: MessageKey;
  help?: MessageKey;
  whole?: boolean; // integers only
  range: [number, number | null];
};

const fields: Field[] = [
  {
    key: "reco_promote_weight",
    label: "owner.recoPromoteWeight",
    help: "owner.recoPromoteWeightHelp",
    range: [0, 10],
  },
  {
    key: "reco_margin_weight",
    label: "owner.recoMarginWeight",
    help: "owner.recoMarginWeightHelp",
    range: [0, 10],
  },
  {
    key: "reco_max_items",
    label: "owner.recoMaxItems",
    help: "owner.recoMaxItemsHelp",
    whole: true,
    range: [1, 5],
  },
  {
    key: "reco_min_support",
    label: "owner.recoMinSupport",
    help: "owner.recoMinSupportHelp",
    range: [0, 1],
  },
  {
    key: "reco_min_confidence",
    label: "owner.recoMinConfidence",
    range: [0, 1],
  },
  { key: "reco_min_lift", label: "owner.recoMinLift", range: [0, 100] },
  {
    key: "reco_min_orders",
    label: "owner.recoMinOrders",
    help: "owner.recoMinOrdersHelp",
    whole: true,
    range: [0, null],
  },
];

type Draft = Record<RecoSettingKey, string>;

const toDraft = (settings: RecoSettingsData): Draft =>
  Object.fromEntries(
    fields.map(({ key }) => [key, formatDecimal(settings[key])]),
  ) as Draft;

// A field's value, checked by the same schema the server uses.
function parseField(field: Field, text: string): number | null {
  const value = field.whole
    ? /^\s*\d{1,9}\s*$/.test(text)
      ? Number(text)
      : null
    : parseDecimalInput(text);
  if (value === null) return null;
  return settingDefinitions[field.key].schema.safeParse(value).success
    ? value
    : null;
}

function fieldError(field: Field): string {
  const [min, max] = field.range;
  return max === null
    ? t("owner.recoWholeNumber")
    : t("owner.recoNumberRange", {
        min: formatDecimal(min),
        max: formatDecimal(max),
      });
}

// "Pengaturan": the weights apply to the next suggestion, the thresholds to
// the next run. Only changed values are sent; the server audits each one.
function SettingsCard({ initial }: { initial: RecoSettingsData }) {
  const formId = useId();
  const signedOut = useSignedOutGuard();
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(() => toDraft(initial));
  const [errors, setErrors] = useState<Partial<Record<RecoSettingKey, string>>>(
    {},
  );
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{
    tone: "success" | "danger";
    text: string;
  } | null>(null);

  const values = Object.fromEntries(
    fields.map((field) => [field.key, parseField(field, draft[field.key])]),
  ) as Record<RecoSettingKey, number | null>;
  const changed = fields.filter(
    ({ key }) => values[key] === null || values[key] !== saved[key],
  );

  async function save(event: FormEvent) {
    event.preventDefault();
    const invalid = fields.filter(({ key }) => values[key] === null);
    if (invalid.length > 0) {
      setErrors(
        Object.fromEntries(
          invalid.map((field) => [field.key, fieldError(field)]),
        ),
      );
      return;
    }
    setErrors({});
    if (changed.length === 0) return;
    setBusy(true);
    setNotice(null);
    const body = Object.fromEntries(
      changed.map(({ key }) => [key, values[key]]),
    );
    const result = await api("/api/owner/recommendations/settings", {
      method: "PUT",
      body,
    });
    if (signedOut(result)) return;
    setBusy(false);
    if (!result.ok) {
      setNotice({ tone: "danger", text: result.error.message });
      return;
    }
    const next = { ...saved, ...body } as RecoSettingsData;
    setSaved(next);
    setDraft(toDraft(next));
    setNotice({ tone: "success", text: t("owner.recoSettingsSaved") });
  }

  const support = values.reco_min_support;
  return (
    <section
      aria-labelledby={`${formId}-title`}
      className="flex flex-col gap-4 rounded-card bg-surface p-5 sm:p-6"
    >
      <h2 id={`${formId}-title`} className="text-h2 text-ink">
        {t("owner.recoSettings")}
      </h2>
      <form
        id={formId}
        noValidate
        onSubmit={save}
        className="flex flex-col gap-4"
      >
        {fields.map((field) => (
          <TextField
            key={field.key}
            label={t(field.label)}
            inputMode={field.whole ? "numeric" : "decimal"}
            value={draft[field.key]}
            onChange={(event) => {
              setNotice(null);
              setDraft((current) => ({
                ...current,
                [field.key]: event.target.value,
              }));
            }}
            error={errors[field.key]}
            helper={
              field.key === "reco_min_support"
                ? support === null
                  ? undefined
                  : t("owner.recoMinSupportHelp", {
                      percent: `${formatDecimal(support * 100)}%`,
                    })
                : field.help && t(field.help)
            }
          />
        ))}
        <p className="text-caption text-ink-muted">
          {t("owner.recoSettingsNote")}
        </p>
        {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
        <Button
          type="submit"
          loading={busy}
          disabled={changed.length === 0}
          icon={<Check aria-hidden="true" />}
        >
          {t("owner.save")}
        </Button>
      </form>
    </section>
  );
}

// "Menu yang dipromosikan": every active item, promoted first. The switch is
// the O-03 "Promosikan" flag (FR-RC-05).
function PromotedCard({
  items,
  onChanged,
}: {
  items: RecommendationData["items"];
  onChanged: () => Promise<void>;
}) {
  const id = useId();
  const signedOut = useSignedOutGuard();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggle(itemId: string, isPromoted: boolean) {
    setPending(itemId);
    setError(null);
    const result = await api(`/api/owner/menu-items/${itemId}`, {
      method: "PATCH",
      body: { isPromoted },
    });
    if (signedOut(result)) return;
    if (!result.ok) setError(result.error.message);
    await Promise.all([
      onChanged(),
      queryClient.invalidateQueries({ queryKey: MENU_QUERY }),
    ]);
    setPending(null);
  }

  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-4 rounded-card bg-surface p-5 sm:p-6"
    >
      <div>
        <h2 id={id} className="text-h2 text-ink">
          {t("owner.recoPromoted")}
        </h2>
        <p className="text-caption text-ink-muted">
          {t("owner.recoPromotedHelp")}
        </p>
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
      <ul className="flex flex-col gap-4">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <p
                id={`${id}-${item.id}`}
                className="text-owner-body font-semibold text-ink"
              >
                {item.name}
              </p>
              {item.marginPermille !== null && (
                <p className="text-caption text-ink-muted">
                  {t("owner.recoPromotedMargin", {
                    percent: formatPermille(item.marginPermille),
                  })}
                </p>
              )}
            </div>
            <Switch
              checked={item.isPromoted}
              disabled={pending !== null}
              aria-labelledby={`${id}-${item.id}`}
              onCheckedChange={(next) => toggle(item.id, next)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function SectionHead({
  id,
  title,
  seeded,
  children,
}: {
  id: string;
  title: string;
  seeded?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <h2 id={id} className="min-w-0 flex-1 text-h2 text-ink">
        {title}
      </h2>
      {seeded && <Tag tone="info">{t("owner.seedData")}</Tag>}
      {children}
    </div>
  );
}

const num = "text-right font-mono font-medium";
// Headers stay in the sans: mono is for the figures only (Design §4.3).
const numHead = "text-right";

// "Aturan teratas": the active rules by confidence, then lift.
function RulesTable({ data }: { data: RecommendationData }) {
  const id = useId();
  const { rules, seeded } = data.rules;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <SectionHead
        id={id}
        title={t("owner.recoRules")}
        seeded={seeded && rules.length > 0}
      />
      {rules.length === 0 ? (
        <p className="rounded-card bg-surface p-5 text-owner-body text-ink-muted">
          {t("owner.recoRulesNone")}
        </p>
      ) : (
        <TableCard label={t("owner.recoRules")} minWidth="min-w-[40rem]">
          <colgroup>
            <col />
            <col className="w-[28%]" />
            <col className="w-24" />
            <col className="w-28" />
            <col className="w-20" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className={thClass}>
                {t("owner.recoRuleIf")}
              </th>
              <th scope="col" className={thClass}>
                {t("owner.recoRuleThen")}
              </th>
              <th scope="col" className={cn(thClass, numHead)}>
                {t("owner.recoRuleSupport")}
              </th>
              <th scope="col" className={cn(thClass, numHead)}>
                {t("owner.recoRuleConfidence")}
              </th>
              <th scope="col" className={cn(thClass, numHead)}>
                {t("owner.recoRuleLift")}
              </th>
            </tr>
          </thead>
          <tbody>
            {rules.map((rule) => (
              <tr key={rule.id}>
                <th scope="row" className={cn(tdClass, "font-semibold")}>
                  {rule.antecedent.join(" + ")}
                </th>
                <td className={tdClass}>{rule.consequent}</td>
                <td className={cn(tdClass, num)}>
                  {formatDecimal(rule.support, 3)}
                </td>
                <td className={cn(tdClass, num)}>
                  {formatDecimal(rule.confidence, 2)}
                </td>
                <td className={cn(tdClass, num)}>
                  {formatDecimal(rule.lift, 2)}
                </td>
              </tr>
            ))}
          </tbody>
        </TableCard>
      )}
    </section>
  );
}

// "Performa": per suggested item in the period, most accepted first.
function Performance({
  data,
  period,
  onPeriod,
}: {
  data: RecommendationData;
  period: RecoPeriod;
  onPeriod: (period: RecoPeriod) => void;
}) {
  const id = useId();
  const title = t(perfTitle[data.period]);
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <SectionHead id={id} title={title}>
        <SelectField
          label={t("owner.dashboardPeriod")}
          className="w-full sm:w-52"
          value={period}
          onChange={(event) => onPeriod(event.target.value as RecoPeriod)}
          options={recoPeriods.map((value) => ({
            value,
            label: t(periodLabel[value]),
          }))}
        />
      </SectionHead>
      {data.performance.length === 0 ? (
        <p className="rounded-card bg-surface p-5 text-owner-body text-ink-muted">
          {t("owner.recoNone")}
        </p>
      ) : (
        <TableCard label={title} minWidth="min-w-[40rem]">
          <colgroup>
            <col />
            <col className="w-28" />
            <col className="w-24" />
            <col className="w-24" />
            <col className="w-36" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className={thClass}>
                {t("owner.recoPerfItem")}
              </th>
              <th scope="col" className={cn(thClass, numHead)}>
                {t("owner.recoPerfShown")}
              </th>
              <th scope="col" className={cn(thClass, numHead)}>
                {t("owner.recoPerfAccepted")}
              </th>
              <th scope="col" className={cn(thClass, numHead)}>
                {t("owner.recoPerfRate")}
              </th>
              <th scope="col" className={cn(thClass, numHead)}>
                {t("owner.recoPerfRevenue")}
              </th>
            </tr>
          </thead>
          <tbody>
            {data.performance.map((row) => (
              <tr key={row.itemId}>
                <th scope="row" className={cn(tdClass, "font-semibold")}>
                  {row.name}
                </th>
                <td className={cn(tdClass, num)}>{row.shown}</td>
                <td className={cn(tdClass, num)}>{row.accepted}</td>
                <td className={cn(tdClass, num)}>
                  {row.percent === null ? "—" : `${row.percent}%`}
                </td>
                <td className={cn(tdClass, num)}>
                  {formatRupiah(row.revenue)}
                </td>
              </tr>
            ))}
          </tbody>
        </TableCard>
      )}
    </section>
  );
}
