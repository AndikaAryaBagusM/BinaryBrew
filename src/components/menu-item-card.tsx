import { Plus, Sparkles } from "lucide-react";
import { t } from "@/i18n";
import { cn } from "@/lib/cn";
import { formatRupiah } from "@/lib/money";
import type { PublicMenuItem } from "@/modules/menu/service";

// Menu card (Design §5, C-01): name, short description, price and a "+"
// button. Sold-out items stay visible with a muted price, a greyed tile, a
// mono "HABIS" tag and a disabled button. Without a photo, a tinted tile shows the first letter (§4.5).
// A promoted item shows a small "Rekomendasi" tag next to the price (Figma
// "Menu card" 5:67), not when it is sold out.
export type MenuItemCardProps = {
  item: PublicMenuItem;
  onAdd?: () => void;
};

export function MenuItemCard({ item, onAdd }: MenuItemCardProps) {
  const soldOut = !item.isAvailable;
  return (
    <article className="flex gap-3 rounded-card bg-surface p-3 shadow-card">
      <div className={cn("shrink-0", soldOut && "opacity-50 grayscale")}>
        {item.imageUrl ? (
          // Owner-uploaded WebP, ≤ 100 KB (Design §4.5).
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.imageUrl}
            alt={item.name}
            width={88}
            height={66}
            loading="lazy"
            className="h-[66px] w-[88px] rounded-control object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex h-[66px] w-[88px] items-center justify-center rounded-control bg-select font-mono text-h1 font-medium text-price"
          >
            {item.name.charAt(0).toUpperCase()}
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="text-label text-ink">{item.name}</h3>
        {item.description && (
          <p className="mt-0.5 line-clamp-2 text-body text-ink-muted">
            {item.description}
          </p>
        )}
        {/* Wraps at large text sizes (Design §10 Zoom); the button stays right. */}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span
              className={cn(
                "font-mono text-label font-medium",
                soldOut ? "text-ink-muted" : "text-price",
              )}
            >
              {formatRupiah(item.price)}
            </span>
            {item.isPromoted && !soldOut && (
              <span className="inline-flex items-center gap-1 rounded-full bg-select px-2 py-0.5 text-caption font-medium text-brand">
                <Sparkles aria-hidden="true" size={14} />
                {t("menu.recommended")}
              </span>
            )}
          </div>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            {soldOut && (
              <span className="rounded-control border border-border-strong px-2 py-0.5 font-mono text-caption font-medium tracking-[0.12em] text-ink-muted uppercase">
                {t("menu.soldOut")}
              </span>
            )}
            <button
              type="button"
              aria-label={t("menu.addItem", { name: item.name })}
              disabled={soldOut}
              onClick={onAdd}
              className="focus-ring flex size-11 cursor-pointer items-center justify-center rounded-full bg-brand text-on-brand transition-colors duration-100 active:bg-brand-pressed disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus aria-hidden="true" size={22} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
