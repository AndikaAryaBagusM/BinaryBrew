import type { ReactNode } from "react";
import { BrandWordmark } from "@/components/brand-wordmark";

// S-02 and S-10 header (Design §6.2, R-03): an indigo band with the motif,
// like the customer header band; the menu and the queue below stay light so
// they scan fast all day. Actions on it are white outlines.
export const headerButton =
  "focus-ring flex h-14 shrink-0 cursor-pointer items-center gap-2 rounded-full border-[1.5px] border-on-brand-muted/50 px-5 text-counter-label text-on-brand transition-colors duration-100 active:bg-brand";

export function CounterHeader({ children }: { children: ReactNode }) {
  return (
    <header className="motif flex h-18 shrink-0 items-center gap-4 bg-brand-dark px-6 text-on-brand">
      <BrandWordmark theme="dark" />
      {children}
    </header>
  );
}
