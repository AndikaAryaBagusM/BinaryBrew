"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  Boxes,
  ClipboardList,
  Coffee,
  LayoutDashboard,
  LogOut,
  type LucideIcon,
  Menu,
  PackagePlus,
  Percent,
  QrCode,
  Receipt,
  Scale,
  ScrollText,
  Sparkles,
  Settings,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { BrandWordmark } from "@/components/brand-wordmark";
import { Modal } from "@/components/modal";
import { type MessageKey, t } from "@/i18n";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { initials } from "@/lib/initials";
import { useEventStream } from "@/lib/use-event-stream";
import { LOW_STOCK_QUERY, useLowStock } from "./owner-queries";

// The Figma nav (O-02 18:125). On a phone the bottom tabs are the sections
// (Figma 18:502: Dasbor, Menu, Stok, Laporan, Lainnya); a section with one
// page opens it, one with more lists its pages. Dasbor carries the low-stock count (P2-07), kept live by the owner stream.
// R-05: the sidebar (and the phone's top bar) is the indigo motif field,
// like the Counter header; tables and forms stay on the light ground.
type NavLink = {
  href: string;
  label: MessageKey;
  icon: LucideIcon;
  lowStockBadge?: true;
};
const sections: {
  label: MessageKey;
  tab: MessageKey;
  icon: LucideIcon;
  links: NavLink[];
}[] = [
  {
    label: "owner.navSectionSummary",
    tab: "owner.navDashboard",
    icon: LayoutDashboard,
    links: [
      {
        href: "/owner/dashboard",
        label: "owner.navDashboard",
        icon: LayoutDashboard,
        lowStockBadge: true,
      },
    ],
  },
  {
    label: "owner.navSectionMenu",
    tab: "owner.navSectionMenu",
    icon: Coffee,
    links: [
      { href: "/owner/menu", label: "owner.navMenu", icon: Coffee },
      {
        href: "/owner/modifiers",
        label: "owner.navModifiers",
        icon: SlidersHorizontal,
      },
    ],
  },
  {
    label: "owner.navSectionStock",
    tab: "owner.navSectionStock",
    icon: Boxes,
    links: [
      {
        href: "/owner/ingredients",
        label: "owner.navIngredients",
        icon: Boxes,
      },
      { href: "/owner/restock", label: "owner.navRestock", icon: PackagePlus },
      {
        href: "/owner/stock-count",
        label: "owner.navStockCount",
        icon: ClipboardList,
      },
    ],
  },
  {
    label: "owner.navSectionReports",
    tab: "owner.navSectionReports",
    icon: Percent,
    links: [
      { href: "/owner/reports/hpp", label: "owner.navHpp", icon: Percent },
      {
        href: "/owner/reports/variance",
        label: "owner.navVariance",
        icon: Scale,
      },
      {
        href: "/owner/recommendations",
        label: "owner.navReco",
        icon: Sparkles,
      },
    ],
  },
  {
    label: "owner.navSectionOperations",
    tab: "owner.navMore",
    icon: Menu,
    links: [
      { href: "/owner/orders", label: "owner.navOrders", icon: Receipt },
      { href: "/owner/users", label: "owner.navUsers", icon: Users },
      { href: "/owner/settings", label: "owner.navSettings", icon: Settings },
      { href: "/owner/audit", label: "owner.navAudit", icon: ScrollText },
      { href: "/owner/qr", label: "owner.navQr", icon: QrCode },
    ],
  },
];

export function OwnerNav({ name }: { name: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const [openSection, setOpenSection] = useState<MessageKey | null>(null);
  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  // A sale that makes an ingredient low arrives at once; polling is the
  // safety net, faster while the stream is down.
  const queryClient = useQueryClient();
  const { lost } = useEventStream(
    "/api/stream/owner",
    ["stock", "sync"],
    () => void queryClient.invalidateQueries({ queryKey: LOW_STOCK_QUERY }),
  );
  const lowStock = useLowStock(undefined, lost ? 10_000 : 60_000);
  const lowCount = lowStock.data?.items.length ?? 0;

  async function logout() {
    setLeaving(true);
    await api("/api/auth/logout", { method: "POST" });
    router.replace("/owner/login");
    router.refresh();
  }

  const logoutButton = (
    <button
      type="button"
      aria-label={t("owner.logout")}
      title={t("owner.logout")}
      disabled={leaving}
      onClick={() => void logout()}
      className="focus-ring flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-card text-on-brand active:bg-brand disabled:opacity-40"
    >
      <LogOut aria-hidden="true" size={20} />
    </button>
  );

  return (
    <>
      {/* Laptop: sidebar (Figma 19:305) */}
      <nav
        aria-label={t("owner.navLabel")}
        className="motif sticky top-0 hidden h-dvh w-66 shrink-0 flex-col bg-brand-dark text-on-brand [--focus-color:var(--color-on-brand)] [--focus-gap:var(--color-brand-dark)] [--motif-opacity:0.05] lg:flex"
      >
        {/* The list scrolls inside the motif field, so the print never ends
            partway down the column. */}
        <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-4">
          <div className="px-2 pt-1 pb-3">
            <BrandWordmark theme="dark" />
          </div>
          {sections.map((section) => (
            <div key={section.label} className="flex flex-col gap-0.5">
              <p className="px-3 pt-3 pb-1 text-caption font-medium tracking-[0.08em] text-on-brand-muted uppercase">
                {t(section.label)}
              </p>
              {section.links.map(
                ({ href, label, icon: Icon, lowStockBadge }) => (
                  <Link
                    key={href}
                    href={href}
                    aria-current={isActive(href) ? "page" : undefined}
                    className={cn(
                      "focus-ring flex h-11 items-center gap-3 rounded-card px-3 text-owner-body transition-colors duration-100",
                      isActive(href)
                        ? "bg-surface font-semibold text-brand-dark"
                        : "text-on-brand-muted hover:bg-brand hover:text-on-brand",
                    )}
                  >
                    <Icon aria-hidden="true" size={20} />
                    {t(label)}
                    {lowStockBadge && (
                      <CountBadge count={lowCount} className="ml-auto" />
                    )}
                  </Link>
                ),
              )}
            </div>
          ))}
          <div className="flex-1" />
          <div className="flex items-center gap-2.5 border-t border-on-brand-muted/25 px-2 pt-4 pb-1">
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-caption font-medium text-on-brand"
            >
              {initials(name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-owner-body font-semibold">{name}</p>
              <p className="text-caption text-on-brand-muted">
                {t("counter.roleOwner")}
              </p>
            </div>
            {logoutButton}
          </div>
        </div>
      </nav>

      {/* Phone: top bar and bottom tabs */}
      <header className="motif fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between bg-brand-dark px-4 text-on-brand [--focus-color:var(--color-on-brand)] [--focus-gap:var(--color-brand-dark)] [--motif-opacity:0.05] lg:hidden">
        <BrandWordmark theme="dark" />
        {logoutButton}
      </header>
      <nav
        aria-label={t("owner.navLabel")}
        className="fixed inset-x-0 bottom-0 z-30 grid auto-cols-fr grid-flow-col border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {sections.map((section) => {
          const active = section.links.some((link) => isActive(link.href));
          const Icon = section.icon;
          const tabClass = cn(
            "focus-ring flex h-16 cursor-pointer flex-col items-center justify-center gap-1 px-1 text-center text-caption",
            active ? "font-semibold text-brand-dark" : "text-ink-muted",
          );
          const badge = section.links.some((link) => link.lowStockBadge);
          const content = (
            <>
              <span className="relative">
                <Icon aria-hidden="true" size={22} />
                {badge && (
                  <CountBadge
                    count={lowCount}
                    className="absolute -top-1.5 left-4"
                  />
                )}
              </span>
              {t(section.tab)}
            </>
          );
          return section.links.length === 1 ? (
            <Link
              key={section.label}
              href={section.links[0]!.href}
              aria-current={active ? "page" : undefined}
              className={tabClass}
            >
              {content}
            </Link>
          ) : (
            <button
              key={section.label}
              type="button"
              aria-haspopup="dialog"
              aria-current={active ? "page" : undefined}
              onClick={() => setOpenSection(section.label)}
              className={tabClass}
            >
              {content}
            </button>
          );
        })}
      </nav>
      {sections
        .filter((section) => section.label === openSection)
        .map((section) => (
          <Modal
            key={section.label}
            title={t(section.tab)}
            width="w-100"
            onClose={() => setOpenSection(null)}
          >
            <ul className="flex flex-col gap-1 px-4 pt-3 pb-5">
              {section.links.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={isActive(href) ? "page" : undefined}
                    onClick={() => setOpenSection(null)}
                    className={cn(
                      "focus-ring flex h-14 items-center gap-3 rounded-card px-3 text-owner-body",
                      isActive(href)
                        ? "bg-select font-semibold text-brand-dark"
                        : "text-ink active:bg-surface-sunken",
                    )}
                  >
                    <Icon aria-hidden="true" size={22} />
                    {t(label)}
                  </Link>
                </li>
              ))}
            </ul>
          </Modal>
        ))}
    </>
  );
}

// The number of low ingredients; read out as "n bahan menipis".
function CountBadge({
  count,
  className,
}: {
  count: number;
  className?: string;
}) {
  if (count === 0) return null;
  return (
    <span
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1.5 font-mono text-caption leading-none font-medium text-on-brand",
        className,
      )}
    >
      <span aria-hidden="true">{count}</span>
      <span className="sr-only">{t("owner.lowStockBadge", { n: count })}</span>
    </span>
  );
}
