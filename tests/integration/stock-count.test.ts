import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { closeSql, getDb } from "@/db/client";
import * as schema from "@/db/schema";
import {
  elevate,
  ownerLogin,
  pinLogin,
  resetAuthRateLimits,
  type SessionUser,
} from "@/modules/auth/service";
import {
  type StockEvent,
  subscribeToStockEvents,
} from "@/modules/inventory/events";
import {
  createIngredient,
  getStockCountSheet,
  getStockVariance,
  recordRestocks,
  recordStockCount,
  updateIngredient,
} from "@/modules/inventory/service";
import { createDevice, createUser, unique } from "./auth-fixtures";
import { stockLedgerMismatches } from "./stock-ledger";

// P3-02 (FR-IV-07, FR-IV-08; Schema §5.6). Acceptance: a count with
// differences requires reasons and the owner PIN; the ledger and stock_qty
// stay equal.

afterAll(() => closeSql());
beforeEach(() => resetAuthRateLimits());

const OWNER_PIN = "864213";
let owner: SessionUser;
let staff: SessionUser;

async function ingredient(stock: number, minStockQty = "0") {
  const { id } = await createIngredient(owner, {
    name: unique("Bahan"),
    kind: "raw",
    unit: "g",
    minStockQty,
    isActive: true,
    opening: { quantity: String(stock), totalCost: stock * 10 },
  });
  return id;
}

const pin = () =>
  elevate(owner, { pin: OWNER_PIN, scope: "stock_adjustment" }).then(
    (e) => e.elevationId,
  );

async function stockOf(id: string) {
  const [row] = await getDb()
    .select({ stockQty: schema.ingredients.stockQty })
    .from(schema.ingredients)
    .where(eq(schema.ingredients.id, id));
  return row!.stockQty;
}

beforeAll(async () => {
  const ownerRow = await createUser({ role: "owner", pin: OWNER_PIN });
  ({ user: owner } = await ownerLogin({
    email: ownerRow.email!,
    password: ownerRow.password,
    ip: unique("ip"),
  }));
  const staffRow = await createUser({ role: "staff", pin: "135790" });
  const device = await createDevice();
  ({ user: staff } = await pinLogin({
    userId: staffRow.id,
    pin: staffRow.pin,
    deviceToken: device.token,
    ip: unique("ip"),
  }));
});

describe("recordStockCount (Schema §5.6)", () => {
  it("adjusts each difference, sets the counted stock and keeps the ledger", async () => {
    const beans = await ingredient(1000);
    const milk = await ingredient(5000);
    const sheet = await getStockCountSheet(owner);
    expect(sheet.ingredients.find((row) => row.id === beans)).toMatchObject({
      stockQty: "1000.000",
    });

    const result = await recordStockCount(owner, {
      rows: [
        {
          ingredientId: beans,
          systemQty: "1000.000",
          countedQty: "930",
          reason: "waste",
        },
        // Matches: stored without a reason, no movement.
        {
          ingredientId: milk,
          systemQty: "5000",
          countedQty: "5000.000",
          reason: "spillage",
        },
      ],
      elevationId: await pin(),
    });
    expect(result).toMatchObject({ counted: 2, adjusted: 1 });

    expect(await stockOf(beans)).toBe("930.000");
    expect(await stockOf(milk)).toBe("5000.000");
    const movements = await getDb()
      .select()
      .from(schema.stockMovements)
      .where(eq(schema.stockMovements.refId, result.id));
    expect(movements).toEqual([
      expect.objectContaining({
        ingredientId: beans,
        type: "count_adjustment",
        qtyDelta: "-70.000",
        refType: "stock_count",
        note: "waste",
        createdBy: owner.userId,
      }),
    ]);
    const items = await getDb()
      .select()
      .from(schema.stockCountItems)
      .where(eq(schema.stockCountItems.stockCountId, result.id));
    expect(
      items.map(({ ingredientId, varianceQty, reason }) => ({
        ingredientId,
        varianceQty,
        reason,
      })),
    ).toEqual(
      expect.arrayContaining([
        { ingredientId: beans, varianceQty: "-70.000", reason: "waste" },
        { ingredientId: milk, varianceQty: "0.000", reason: null },
      ]),
    );
    const [count] = await getDb()
      .select()
      .from(schema.stockCounts)
      .where(eq(schema.stockCounts.id, result.id));
    expect(count!.countedBy).toBe(owner.userId);

    const [log] = await getDb()
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.action, "stock.count"),
          eq(schema.auditLogs.entityId, result.id),
        ),
      );
    expect(log!.metadata).toMatchObject({
      counted: 2,
      adjusted: 1,
      adjustments: [
        {
          ingredientId: beans,
          from: "1000.000",
          to: "930.000",
          reason: "waste",
        },
      ],
    });
    expect(await stockLedgerMismatches()).toEqual([]);
    expect((await getStockCountSheet(owner)).lastCountedAt).toBeInstanceOf(
      Date,
    );
  });

  it("counts below zero stock up to what is on the shelf", async () => {
    const tea = await ingredient(10);
    // A sale took more than the system had (BR-05), simulated in the ledger.
    await getDb().transaction(async (tx) => {
      await tx.insert(schema.stockMovements).values({
        ingredientId: tea,
        type: "sale_deduction",
        qtyDelta: "-12.000",
      });
      await tx
        .update(schema.ingredients)
        .set({ stockQty: "-2.000" })
        .where(eq(schema.ingredients.id, tea));
    });
    await recordStockCount(owner, {
      rows: [
        {
          ingredientId: tea,
          systemQty: "-2",
          countedQty: "18",
          reason: "counting_error",
        },
      ],
      elevationId: await pin(),
    });
    expect(await stockOf(tea)).toBe("18.000");
    expect(await stockLedgerMismatches()).toEqual([]);
  });

  it("refuses a difference without a reason and changes nothing", async () => {
    const beans = await ingredient(1000);
    await expect(
      recordStockCount(owner, {
        rows: [
          {
            ingredientId: beans,
            systemQty: "1000",
            countedQty: "900",
            reason: null,
          },
        ],
        elevationId: await pin(),
      }),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      details: { reason: "reason_required", fields: ["rows.0.reason"] },
    });
    expect(await stockOf(beans)).toBe("1000.000");
  });

  it("refuses when stock moved since the sheet loaded, without spending the PIN", async () => {
    const beans = await ingredient(1000);
    const elevationId = await pin();
    // A delivery arrives while the owner is counting.
    await recordRestocks(staff, {
      lines: [
        {
          ingredientId: beans,
          quantity: "500",
          totalCost: 5000,
          supplierId: null,
          purchasedOn: null,
        },
      ],
    });
    const row = {
      ingredientId: beans,
      countedQty: "1400",
      reason: "waste" as const,
    };
    await expect(
      recordStockCount(owner, {
        rows: [{ ...row, systemQty: "1000" }],
        elevationId,
      }),
    ).rejects.toMatchObject({
      code: "STOCK_CHANGED",
      details: { ingredientIds: [beans] },
    });
    expect(await stockOf(beans)).toBe("1500.000");

    // The refused save rolled back, so the same elevation still works.
    await recordStockCount(owner, {
      rows: [{ ...row, systemQty: "1500" }],
      elevationId,
    });
    expect(await stockOf(beans)).toBe("1400.000");
    expect(await stockLedgerMismatches()).toEqual([]);
  });

  it("needs a fresh owner PIN for every save", async () => {
    const beans = await ingredient(1000);
    const elevationId = await pin();
    const count = (countedQty: string, systemQty: string) =>
      recordStockCount(owner, {
        rows: [{ ingredientId: beans, systemQty, countedQty, reason: "waste" }],
        elevationId,
      });
    await count("990", "1000");
    await expect(count("980", "990")).rejects.toMatchObject({
      code: "ELEVATION_REQUIRED",
    });
    await expect(
      recordStockCount(owner, {
        rows: [
          {
            ingredientId: beans,
            systemQty: "990",
            countedQty: "980",
            reason: "waste",
          },
        ],
        elevationId: crypto.randomUUID(),
      }),
    ).rejects.toMatchObject({ code: "ELEVATION_REQUIRED" });
    expect(await stockOf(beans)).toBe("990.000");
  });

  it("is for the owner only", async () => {
    const beans = await ingredient(1000);
    await expect(
      recordStockCount(staff, {
        rows: [
          {
            ingredientId: beans,
            systemQty: "1000",
            countedQty: "1000",
            reason: null,
          },
        ],
        elevationId: crypto.randomUUID(),
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(getStockCountSheet(staff)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(getStockVariance(staff)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(getStockVariance(null)).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
  });

  it("refuses an ingredient that was switched off", async () => {
    const old = await ingredient(100);
    await updateIngredient(owner, old, { isActive: false });
    await expect(
      recordStockCount(owner, {
        rows: [
          {
            ingredientId: old,
            systemQty: "100",
            countedQty: "0",
            reason: "waste",
          },
        ],
        elevationId: await pin(),
      }),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      details: { reason: "inactive_ingredient" },
    });
  });

  it("announces an ingredient the count finds low (FR-IV-06)", async () => {
    const milk = await ingredient(5000, "4000");
    const events: StockEvent[] = [];
    const unsubscribe = await subscribeToStockEvents((event) =>
      events.push(event),
    );
    try {
      await recordStockCount(owner, {
        rows: [
          {
            ingredientId: milk,
            systemQty: "5000",
            countedQty: "3500",
            reason: "spillage",
          },
        ],
        elevationId: await pin(),
      });
      await expect
        .poll(() => events.some((event) => event.ingredientIds.includes(milk)))
        .toBe(true);
    } finally {
      await unsubscribe();
    }
  });
});

describe("getStockVariance (O-10)", () => {
  it("compares the latest counts, oldest first", async () => {
    const beans = await ingredient(1000);
    const counts: string[] = [];
    let system = 1000;
    for (const counted of [980, 950, 940]) {
      const { id } = await recordStockCount(owner, {
        rows: [
          {
            ingredientId: beans,
            systemQty: String(system),
            countedQty: String(counted),
            reason: counted === 950 ? "spillage" : "waste",
          },
        ],
        elevationId: await pin(),
      });
      counts.push(id);
      system = counted;
    }
    const report = await getStockVariance(owner);
    expect(report.counts).toHaveLength(4);
    expect(report.counts.slice(-3).map((count) => count.id)).toEqual(counts);
    const row = report.rows.find((entry) => entry.ingredientId === beans)!;
    expect(row.latest).toEqual({
      varianceMilli: -10_000,
      percent: (-10 / 950) * 100,
    });
    expect(row.trend.slice(1).map((point) => point?.varianceMilli)).toEqual([
      -20_000, -30_000, -10_000,
    ]);
    expect(row.trend[0]).toBeNull();
    expect(row.topReason).toBe("waste");
  });
});
