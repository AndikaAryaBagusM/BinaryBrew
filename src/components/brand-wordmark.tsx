import { cn } from "@/lib/cn";
import { BrandBadge } from "./brand-mark";

// The Binary Brew logo lock-up (DQ1, docs/04 §4.1): the round blue badge with
// the 0}0 mark, then "binary" in light monospace over "{brew}" in italic, as
// in the owner's logo. "light" sits on white or off-white grounds; "dark" on
// indigo fields and the TV board. The visible text is the accessible name.
export function BrandWordmark({
  size = "s",
  theme = "light",
}: {
  size?: "s" | "l";
  theme?: "light" | "dark";
}) {
  const large = size === "l";
  return (
    <div className={cn("flex items-center", large ? "gap-3" : "gap-2.5")}>
      <BrandBadge className={large ? "size-12" : "size-9"} />
      <span
        className={cn(
          "flex flex-col font-mono leading-none",
          theme === "dark" ? "text-on-brand" : "text-brand-dark",
        )}
      >
        <span
          className={cn(
            "font-light tracking-[0.14em]",
            large ? "text-[1.375rem]" : "text-[1.0625rem]",
          )}
        >
          binary
        </span>
        <span
          className={cn(
            "mt-0.5 italic",
            large ? "text-[0.9375rem]" : "text-[0.75rem]",
          )}
        >
          {"{brew}"}
        </span>
      </span>
    </div>
  );
}
