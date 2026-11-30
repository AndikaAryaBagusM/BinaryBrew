import { describe, expect, it } from "vitest";
import { addDays, businessDate, businessDayStart, formatDay } from "@/lib/time";
import {
  chartHours,
  hourLabel,
  peakWindow,
  periodRange,
  sharePercent,
} from "@/modules/reports/dashboard";
import { formatRupiah, formatRupiahShort } from "@/lib/money";
import { dashboardQuery } from "@/modules/reports/schemas";

// P3-03 (FR-OW-06): the O-02 period, busiest hours, chart and shares.

describe("periodRange", () => {
  it("ends on today's business date, both ends included", () => {
    expect(periodRange("today", "2026-11-30")).toEqual({
      from: "2026-11-30",
      to: "2026-11-30",
    });
    expect(periodRange("7d", "2026-11-30")).toEqual({
      from: "2026-11-24",
      to: "2026-11-30",
    });
    expect(periodRange("30d", "2026-03-01")).toEqual({
      from: "2026-01-31",
      to: "2026-03-01",
    });
  });
});

describe("peakWindow", () => {
  it("finds the three busiest consecutive hours", () => {
    expect(
      peakWindow([
        { hour: 9, orders: 4 },
        { hour: 18, orders: 9 },
        { hour: 19, orders: 11 },
        { hour: 20, orders: 10 },
        { hour: 21, orders: 5 },
      ]),
    ).toEqual({ start: 18, end: 21, orders: 30 });
  });

  it("takes the earliest window on a tie, starting on an order", () => {
    expect(
      peakWindow([
        { hour: 8, orders: 3 },
        { hour: 14, orders: 3 },
      ]),
    ).toEqual({ start: 8, end: 11, orders: 3 });
  });

  it("stays within the day", () => {
    expect(peakWindow([{ hour: 23, orders: 2 }])).toEqual({
      start: 21,
      end: 24,
      orders: 2,
    });
    expect(peakWindow([{ hour: 0, orders: 1 }])).toEqual({
      start: 0,
      end: 3,
      orders: 1,
    });
  });

  it("has none without orders", () => {
    expect(peakWindow([])).toBeNull();
    expect(peakWindow([{ hour: 10, orders: 0 }])).toBeNull();
  });
});

describe("chartHours", () => {
  it("shows opening hours, 07.00 to 22.00, with zeros", () => {
    const hours = chartHours([{ hour: 19, orders: 4 }]);
    expect(hours.map((entry) => entry.hour)).toEqual(
      Array.from({ length: 15 }, (_, index) => 7 + index),
    );
    expect(hours.find((entry) => entry.hour === 19)!.orders).toBe(4);
    expect(hours.find((entry) => entry.hour === 7)!.orders).toBe(0);
  });

  it("widens to hours with orders outside them", () => {
    const hours = chartHours([
      { hour: 5, orders: 1 },
      { hour: 23, orders: 2 },
    ]);
    expect(hours[0]).toEqual({ hour: 5, orders: 1 });
    expect(hours.at(-1)).toEqual({ hour: 23, orders: 2 });
    expect(hours).toHaveLength(19);
  });
});

describe("sharePercent", () => {
  it.each([
    [46, 64, 72],
    [1, 3, 33],
    [2, 3, 67],
    [1, 8, 13],
    [0, 5, 0],
    [5, 5, 100],
  ])("%d of %d → %d%%", (part, whole, percent) => {
    expect(sharePercent(part, whole)).toBe(percent);
  });

  it("has none of nothing", () => {
    expect(sharePercent(0, 0)).toBeNull();
  });
});

describe("hourLabel", () => {
  it("writes hours the Indonesian way", () => {
    expect(hourLabel(7)).toBe("07.00");
    expect(hourLabel(18)).toBe("18.00");
    expect(hourLabel(24)).toBe("24.00");
  });
});

describe("businessDayStart", () => {
  it("is the cutoff on that day, shop time", () => {
    expect(businessDayStart("2026-11-30", "04:00").toISOString()).toBe(
      "2026-11-29T21:00:00.000Z",
    );
    expect(businessDayStart("2026-11-30", "00:00").toISOString()).toBe(
      "2026-11-29T17:00:00.000Z",
    );
  });

  it("is where businessDate turns to that date", () => {
    for (const cutoff of ["04:00", "00:00", "23:30"]) {
      for (const date of ["2026-01-01", "2026-03-01", "2026-12-31"]) {
        const start = businessDayStart(date, cutoff);
        expect(businessDate(start, cutoff)).toBe(date);
        expect(businessDate(new Date(start.getTime() - 1), cutoff)).toBe(
          addDays(date, -1),
        );
      }
    }
  });
});

describe("formatRupiahShort", () => {
  it.each([
    [1_850_000, "Rp 1,85 jt"],
    [11_941_000, "Rp 11,94 jt"],
    [2_000_000, "Rp 2 jt"],
    [1_999_999, "Rp 2 jt"],
  ])("%d → %s", (amount, text) => {
    expect(formatRupiahShort(amount)).toBe(text);
  });

  it("writes amounts under a million in full", () => {
    for (const amount of [999_999, 28_906, 0]) {
      expect(formatRupiahShort(amount)).toBe(formatRupiah(amount));
    }
  });
});

describe("formatDay", () => {
  it("names the weekday", () => {
    expect(formatDay("2026-11-30")).toBe("Senin, 30 Nov 2026");
    expect(formatDay("2026-10-14")).toBe("Rabu, 14 Okt 2026");
  });
});

describe("dashboardQuery", () => {
  it("defaults to today and takes the three periods", () => {
    expect(dashboardQuery.parse({})).toEqual({ period: "today" });
    expect(dashboardQuery.parse({ period: "30d" })).toEqual({ period: "30d" });
    expect(dashboardQuery.safeParse({ period: "90d" }).success).toBe(false);
  });
});
