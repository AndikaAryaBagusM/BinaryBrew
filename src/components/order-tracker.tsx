import { Check } from "lucide-react";
import { t, type MessageKey } from "@/i18n";
import { cn } from "@/lib/cn";

// C-06 tracker (Design §7): Diterima → Disiapkan → Siap diambil. `step` is
// the current one (0–2), 3 when all are done; the current step carries
// aria-current, and the Ready step uses the Ready colours. The steps sit in
// a row when there is room and stack when the text is large (a container
// query in rem, so 200 % text flips it; Design §10 Zoom).
const steps: MessageKey[] = [
  "status.received",
  "status.preparing",
  "status.ready",
];

export function OrderTracker({ step }: { step: number }) {
  return (
    <div className="@container">
      <ol
        aria-label={t("status.trackerLabel")}
        className="flex flex-col gap-3 @[18rem]:flex-row @[18rem]:gap-2"
      >
        {steps.map((label, index) => {
          const done = index < step;
          const current = index === step;
          const ready = index === 2 && (current || done);
          return (
            <li
              key={label}
              aria-current={current ? "step" : undefined}
              className="flex min-w-0 flex-1 items-center gap-3 break-words @[18rem]:flex-col @[18rem]:gap-1.5 @[18rem]:text-center"
            >
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-full border-2 font-mono text-label font-medium",
                  ready
                    ? "border-status-ready-fg bg-status-ready-bg text-status-ready-fg"
                    : done || current
                      ? "border-brand bg-brand text-on-brand"
                      : "border-line bg-surface text-ink-muted",
                )}
              >
                {done || (ready && current) ? (
                  <Check aria-hidden="true" className="size-[1.125em]" />
                ) : (
                  index + 1
                )}
              </span>
              <span
                className={cn(
                  "min-w-0 text-caption",
                  current ? "font-semibold text-ink" : "text-ink-muted",
                )}
              >
                {t(label)}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
