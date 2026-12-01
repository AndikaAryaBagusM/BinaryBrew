import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandBadge } from "@/components/brand-mark";
import { t } from "@/i18n";
import { CategoryTabs } from "./category-tabs";
import { loadMenu } from "./load-menu";
import { MenuSections } from "./menu-sections";
import { MenuSkeleton } from "./menu-skeleton";
import { MyOrders } from "./my-orders";

// QR links are per table and rotate; search engines must not keep them.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// C-01 Menu (FR-CO-01, FR-CO-02) with the C-08 invalid QR and closed states.
// The token is runtime data, so it is read inside Suspense (Cache Components).
export default function MenuPage({ params }: PageProps<"/o/[qrToken]">) {
  return (
    <Suspense fallback={<MenuSkeleton />}>
      {params.then(({ qrToken }) => (
        <Menu qrToken={qrToken} />
      ))}
    </Suspense>
  );
}

async function Menu({ qrToken }: { qrToken: string }) {
  const result = await loadMenu(qrToken);
  if ("edgeState" in result) return result.edgeState;
  const { menu } = result;

  // The indigo band and the blue category rail run edge to edge (Design §6.1);
  // the band scrolls away and the rail sticks.
  return (
    <div className="flex w-full flex-1 flex-col">
      <header className="motif bg-brand-dark px-4 pt-4 pb-6 text-on-brand">
        <div className="mx-auto flex max-w-112 items-center gap-3">
          <BrandBadge className="size-11" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-h2">{menu.shopName}</h1>
            <p className="truncate font-mono text-caption tracking-[0.12em] text-on-brand-muted uppercase">
              {menu.table}
            </p>
          </div>
          <MyOrders />
        </div>
        <p className="mx-auto mt-5 max-w-112 text-h1 text-balance">
          {t("menu.greeting")}
        </p>
      </header>
      <CategoryTabs
        categories={menu.categories.map(({ id, name }) => ({ id, name }))}
      />
      <MenuSections menu={menu} qrToken={qrToken} />
    </div>
  );
}
