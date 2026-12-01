"use client";

import { useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { cn } from "@/lib/cn";

// Sticky, horizontally scrolling category rail (Design §5): pills on a
// logo-blue band. Plain anchor links, so they work before hydration; the
// selected pill follows the section in view and lifts to white.
export function CategoryTabs({
  categories,
}: {
  categories: { id: string; name: string }[];
}) {
  const [active, setActive] = useState(categories[0]?.id);
  const tabs = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        if (visible) setActive(visible.target.id.replace("kategori-", ""));
      },
      // A section is current while it crosses the band just under the tabs.
      { rootMargin: "-80px 0px -70% 0px" },
    );
    for (const { id } of categories) {
      const section = document.getElementById(`kategori-${id}`);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [categories]);

  useEffect(() => {
    tabs.current
      ?.querySelector("[aria-current=true]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);

  return (
    <nav
      aria-label={t("menu.categoriesLabel")}
      className="sticky top-0 z-10 bg-brand shadow-card"
    >
      <div
        ref={tabs}
        className="mx-auto flex max-w-120 gap-2 overflow-x-auto px-4 py-2.5 [scrollbar-width:none]"
      >
        {categories.map(({ id, name }) => (
          <a
            key={id}
            href={`#kategori-${id}`}
            aria-current={id === active ? "true" : undefined}
            onClick={() => setActive(id)}
            className={cn(
              "focus-ring flex min-h-11 shrink-0 items-center rounded-full border-[1.5px] px-4 text-label whitespace-nowrap transition-colors duration-150",
              id === active
                ? "border-surface bg-surface text-brand-dark"
                : "border-on-brand-muted/50 text-on-brand active:bg-brand-pressed",
            )}
          >
            {name}
          </a>
        ))}
      </div>
    </nav>
  );
}
