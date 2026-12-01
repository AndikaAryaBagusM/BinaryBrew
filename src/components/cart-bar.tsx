import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { t } from "@/i18n";
import { formatRupiah } from "@/lib/money";

// Cart bar (Design §5): an indigo bar floating at the bottom once the cart
// has items. The amber count is the customer's own order (the signal colour,
// Design §4.2); the total is in mono. It grows rather than overflows at large
// text sizes (Design §10 Zoom).
export type CartBarProps = { href: string; count: number; total: number };

export function CartBar({ href, count, total }: CartBarProps) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-120 px-3 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
      <Link
        href={href}
        className="focus-ring motif flex min-h-16 items-center gap-3 overflow-hidden rounded-sheet bg-brand-dark px-4 py-2 text-on-brand shadow-sheet transition-colors duration-150 active:bg-ink"
      >
        <span
          aria-hidden="true"
          className="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full bg-signal px-2 font-mono text-label font-bold text-brand-dark"
        >
          {count}
        </span>
        <span className="sr-only">{t("cart.itemCount", { n: count })}</span>
        <span className="min-w-0 flex-1 text-label">{t("cart.view")}</span>
        <span className="shrink-0 font-mono text-label font-medium">
          {formatRupiah(total)}
        </span>
        <ChevronRight aria-hidden="true" size={20} className="shrink-0" />
      </Link>
    </div>
  );
}
