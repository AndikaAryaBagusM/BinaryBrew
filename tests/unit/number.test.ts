import { describe, expect, it } from "vitest";
import { formatDecimal, parseDecimalInput } from "@/lib/number";

// O-11 weights and thresholds (P3-04).

describe("parseDecimalInput", () => {
  it.each([
    ["0,5", 0.5],
    ["0.25", 0.25],
    [" 1,05 ", 1.05],
    ["2", 2],
    ["0,02", 0.02],
    ["300", 300],
  ])("%s → %d", (text, value) => {
    expect(parseDecimalInput(text)).toBe(value);
  });

  it.each(["", "abc", "1.000,5", "-1", "1,", ",5", "0,123456", "1e3"])(
    "refuses %j",
    (text) => {
      expect(parseDecimalInput(text)).toBeNull();
    },
  );

  it("limits the decimals", () => {
    expect(parseDecimalInput("0,123", 2)).toBeNull();
    expect(parseDecimalInput("0,12", 2)).toBe(0.12);
  });
});

describe("formatDecimal", () => {
  it("writes numbers as typed, with a comma", () => {
    expect(formatDecimal(0.5)).toBe("0,5");
    expect(formatDecimal(1.05)).toBe("1,05");
    expect(formatDecimal(300)).toBe("300");
    expect(formatDecimal(2500)).toBe("2500");
  });

  it("keeps a fixed number of decimals when asked", () => {
    expect(formatDecimal(0.089, 3)).toBe("0,089");
    expect(formatDecimal(0.35, 2)).toBe("0,35");
    expect(formatDecimal(2, 2)).toBe("2,00");
  });

  it("round-trips through the parser", () => {
    for (const value of [0, 0.02, 0.15, 1.05, 10]) {
      expect(parseDecimalInput(formatDecimal(value))).toBe(value);
    }
  });
});
