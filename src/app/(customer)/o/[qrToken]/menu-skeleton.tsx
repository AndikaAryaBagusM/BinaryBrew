import { t } from "@/i18n";

// Loading skeleton for C-01 (Design §5): band, rail and three cards.
const block = "bg-surface-sunken motion-safe:animate-pulse";

export function MenuSkeleton() {
  return (
    <div aria-busy="true" className="flex w-full flex-1 flex-col gap-4">
      <span className="sr-only">{t("common.loading")}</span>
      {/* The indigo band and the blue rail, as on C-01. */}
      <div aria-hidden="true" className="h-36 bg-brand-dark" />
      <div aria-hidden="true" className="-mt-4 h-16 bg-brand" />
      <div className="mx-auto flex w-full max-w-120 flex-col gap-4 px-4">
        {[0, 1, 2].map((key) => (
          <div
            key={key}
            aria-hidden="true"
            className={`h-[90px] rounded-card ${block}`}
          />
        ))}
      </div>
    </div>
  );
}
