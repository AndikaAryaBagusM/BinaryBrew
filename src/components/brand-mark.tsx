import { cn } from "@/lib/cn";

// The "0}0" mark from the Binary Brew logo (DQ1, redrawn as SVG from the
// owner's logo and approved 2026-12-01): two zeros joined by a curly brace
// that drops below the baseline. Line art in currentColor.
export const MARK_PATHS = {
  left: { cx: 24.6, cy: 34.2, rx: 18.1, ry: 28.5 },
  right: { cx: 117.9, cy: 34.2, rx: 17.3, ry: 28.5 },
  brace: "M42 33.4L73 24.4V55L79.2 59.6L73 64V90.5L64.5 95",
} as const;

export function BrandMark({
  className,
  strokeWidth = 6.4,
}: {
  className?: string;
  strokeWidth?: number;
}) {
  const { left, right, brace } = MARK_PATHS;
  return (
    <svg
      viewBox="0 0 142 102"
      aria-hidden="true"
      focusable="false"
      className={cn("shrink-0", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="miter"
    >
      <ellipse {...left} />
      <ellipse {...right} />
      <path d={brace} />
    </svg>
  );
}

// The round logo badge: logo blue with the white mark.
export function BrandBadge({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-brand text-on-brand",
        className,
      )}
    >
      <BrandMark className="w-[66%]" strokeWidth={9} />
    </span>
  );
}
