import { describe, expect, it } from "vitest";
import {
  type CountedItem,
  formatVariancePercent,
  variancePercent,
  varianceReport,
} from "@/modules/inventory/count";
import { stockCountBody } from "@/modules/inventory/schemas";

// P3-02 (FR-IV-07, FR-IV-08): the O-10 numbers and the O-08 request.

describe("variancePercent", () => {
  it("is the difference as a share of the system stock", () => {
    expect(variancePercent(1800_000, 1650_000)).toBeCloseTo(-8.333, 3);
    expect(variancePercent(600_000, 600_000)).toBe(0);
    expect(variancePercent(100_000, 110_000)).toBe(10);
  });

  it("has none when the system stock was 0 or below", () => {
    expect(variancePercent(0, 5_000)).toBeNull();
    expect(variancePercent(-2_000, 18_000)).toBeNull();
  });
});

describe("formatVariancePercent", () => {
  it.each([
    [-8.3333, "−8,3%"],
    [-6.05, "−6,1%"],
    [1.25, "+1,3%"],
    [20, "+20,0%"],
    [0, "0%"],
    [-0.04, "−0,0%"],
  ])("%d → %s", (percent, text) => {
    expect(formatVariancePercent(percent)).toBe(text);
  });
});

describe("varianceReport", () => {
  const counts = ["c1", "c2", "c3", "c4"];
  const item = (
    countId: string,
    ingredientId: string,
    systemMilli: number,
    countedMilli: number,
    reason: CountedItem["reason"] = null,
  ): CountedItem => ({
    countId,
    ingredientId,
    name: {
      milk: "Susu UHT",
      beans: "Biji kopi",
      tea: "Teh celup",
      sugar: "Gula",
    }[ingredientId]!,
    unit: "g",
    systemMilli,
    countedMilli,
    reason,
  });

  const items = [
    item("c1", "milk", 1000_000, 960_000, "spillage"),
    item("c2", "milk", 1000_000, 950_000, "spillage"),
    item("c3", "milk", 1000_000, 980_000, "waste"),
    item("c4", "milk", 1800_000, 1650_000, "spillage"),
    item("c2", "beans", 3000_000, 2900_000, "waste"),
    item("c4", "beans", 3250_000, 3180_000, "waste"),
    item("c4", "tea", -2_000, 18_000, "counting_error"),
  ];

  it("lists the largest loss in the latest count first", () => {
    const { rows } = varianceReport(counts, items);
    expect(rows.map((row) => row.ingredientId)).toEqual([
      "milk",
      "beans",
      "tea",
    ]);
  });

  it("keeps each count in order, with gaps for counts that skipped it", () => {
    const beans = varianceReport(counts, items).rows[1]!;
    expect(beans.trend.map((point) => point?.varianceMilli ?? null)).toEqual([
      null,
      -100_000,
      null,
      -70_000,
    ]);
    expect(beans.latest).toEqual({
      varianceMilli: -70_000,
      percent: (-70 / 3250) * 100,
    });
  });

  it("averages the percentages it has", () => {
    const [milk, , tea] = varianceReport(counts, items).rows;
    expect(milk!.averagePercent).toBeCloseTo((-4 - 5 - 2 - 8.3333) / 4, 3);
    expect(tea!.averagePercent).toBeNull();
    expect(tea!.latest).toEqual({ varianceMilli: 20_000, percent: null });
  });

  it("names the most given reason, the more recent on a tie", () => {
    const { rows } = varianceReport(counts, [
      ...items,
      item("c1", "sugar", 100_000, 90_000, "waste"),
      item("c3", "sugar", 100_000, 90_000, "staff_use"),
      item("c4", "sugar", 100_000, 100_000),
    ]);
    const byId = new Map(rows.map((row) => [row.ingredientId, row]));
    expect(byId.get("milk")!.topReason).toBe("spillage");
    expect(byId.get("sugar")!.topReason).toBe("staff_use");
  });

  it("puts an ingredient missing from the latest count after the rest", () => {
    const { rows } = varianceReport(counts, [
      ...items,
      item("c2", "sugar", 100_000, 50_000, "waste"),
    ]);
    expect(rows.at(-1)!.ingredientId).toBe("sugar");
    expect(rows.at(-1)!.latest).toBeNull();
  });

  it("highlights the largest average loss, if any", () => {
    expect(varianceReport(counts, items).highlight?.ingredientId).toBe("milk");
    expect(
      varianceReport(counts, [item("c4", "beans", 100_000, 120_000, "other")])
        .highlight,
    ).toBeNull();
    expect(varianceReport([], [])).toEqual({ rows: [], highlight: null });
  });
});

describe("stockCountBody", () => {
  const id = "0b9c6f0e-6a5c-4d61-9d7e-1f0d3b8a2c11";
  const elevationId = "5f1d2c3b-4a59-4e68-8f7a-9b0c1d2e3f40";
  const row = { ingredientId: id, systemQty: "-2", countedQty: "18" };

  it("takes the counted rows with the system stock that was shown", () => {
    expect(stockCountBody.parse({ rows: [row], elevationId }).rows[0]).toEqual({
      ...row,
      reason: null,
    });
  });

  it.each([
    ["no rows", { rows: [], elevationId }],
    ["a negative count", { rows: [{ ...row, countedQty: "-1" }], elevationId }],
    ["an unknown reason", { rows: [{ ...row, reason: "theft" }], elevationId }],
    ["the same ingredient twice", { rows: [row, row], elevationId }],
    ["no PIN", { rows: [row] }],
    [
      "more than 3 decimals",
      { rows: [{ ...row, countedQty: "1.2345" }], elevationId },
    ],
  ])("refuses %s", (_label, body) => {
    expect(stockCountBody.safeParse(body).success).toBe(false);
  });
});
