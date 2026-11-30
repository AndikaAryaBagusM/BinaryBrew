// Plain decimal numbers typed by the owner (O-11 weights and thresholds):
// "0,5", "1.05", "2" → 0.5, 1.05, 2. Indonesian comma or a dot, no
// thousands separators, at most `maxFraction` decimals; null otherwise.
export function parseDecimalInput(
  text: string,
  maxFraction = 5,
): number | null {
  const match = /^\s*(\d{1,6})(?:[.,](\d+))?\s*$/.exec(text);
  if (!match) return null;
  const fraction = match[2] ?? "";
  if (fraction.length > maxFraction) return null;
  return Number(`${match[1]}.${fraction || "0"}`);
}

const formats = new Map<number, Intl.NumberFormat>();

// 0.5 → "0,5" (as typed: no grouping, only the decimals it has) or, with
// `digits`, exactly that many: formatDecimal(0.089, 3) → "0,089".
export function formatDecimal(value: number, digits?: number): string {
  const key = digits ?? -1;
  let format = formats.get(key);
  if (!format) {
    format = new Intl.NumberFormat("id-ID", {
      useGrouping: false,
      minimumFractionDigits: digits ?? 0,
      maximumFractionDigits: digits ?? 5,
    });
    formats.set(key, format);
  }
  return format.format(value);
}
