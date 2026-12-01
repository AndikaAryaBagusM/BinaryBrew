import { cn } from "@/lib/cn";
import { BrandBadge } from "./brand-mark";

// The Binary Brew logo lock-up (DQ1, docs/04 §4.1): the round blue badge with
// the 0}0 mark, then "binary" in light monospace over "{brew}" in italic, as
// in the owner's logo. "light" sits on white or off-white grounds; "dark" on
// indigo fields and the TV board. The visible text is the accessible name.
// "xl" is the board's empty screen (T-01), read across the room; it scales
// with the screen, in the logo's own proportions.
export function BrandWordmark({
  size = "s",
  theme = "light",
}: {
  size?: "s" | "l" | "xl";
  theme?: "light" | "dark";
}) {
  const steps = {
    s: {
      gap: "gap-2.5",
      badge: "size-9",
      name: "text-[1.0625rem]",
      brew: "text-[0.75rem]",
    },
    l: {
      gap: "gap-3",
      badge: "size-12",
      name: "text-[1.375rem]",
      brew: "text-[0.9375rem]",
    },
    xl: {
      gap: "gap-[1.6vw]",
      badge: "size-[9vw]",
      name: "text-[4.1vw]",
      brew: "text-[2.8vw]",
    },
  }[size];
  return (
    <div className={cn("flex items-center", steps.gap)}>
      <BrandBadge className={steps.badge} />
      <span
        className={cn(
          "flex flex-col text-left font-mono leading-none",
          theme === "dark" ? "text-on-brand" : "text-brand-dark",
        )}
      >
        <span className={cn("font-light tracking-[0.14em]", steps.name)}>
          binary
        </span>
        <span className={cn("mt-[0.15em] italic", steps.brew)}>{"{brew}"}</span>
      </span>
    </div>
  );
}
