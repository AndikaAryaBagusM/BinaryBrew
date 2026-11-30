import { and, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { GET as reportGet } from "@/app/api/owner/recommendations/route";
import { POST as runPost } from "@/app/api/owner/recommendations/run/route";
import { PUT as settingsPut } from "@/app/api/owner/recommendations/settings/route";
import { closeSql, getDb, getSql } from "@/db/client";
import * as schema from "@/db/schema";
import { randomToken } from "@/lib/ids";
import { SESSION_COOKIE } from "@/modules/auth/cookies";
import {
  type Login,
  ownerLogin,
  pinLogin,
  resetAuthRateLimits,
} from "@/modules/auth/service";
import { createIngredient } from "@/modules/inventory/service";
import { setRecipe } from "@/modules/menu/service";
import {
  recalculateRules,
  resetRecommendationRateLimits,
  suggestItems,
} from "@/modules/recommendations/service";
import { getRecommendationReport } from "@/modules/reports/service";
import {
  getRecoSettings,
  type RecoSettings,
  setSettings,
} from "@/modules/settings/service";
import { createDevice, createUser, unique } from "./auth-fixtures";
import { createCatalog } from "./menu-fixtures";

// P3-04 acceptance (FR-RC-08, FR-RC-09, O-11): changing the weights changes
// the ranking, and the performance report matches the events (docs/05 §6).
// Events and orders sit in May 2032, away from every other test; the rules
// part is compared with the reference queries, since other files leave
// active rules behind.

let owner: Login;
let staff: Login;
let catalog: Awaited<ReturnType<typeof createCatalog>>;
let before: RecoSettings;

const NOW = new Date("2032-05-10T12:00:00+07:00");
const at = (date: string, time: string) => new Date(`${date}T${time}:00+07:00`);

beforeAll(async () => {
  before = await getRecoSettings();
  const ownerRow = await createUser({ role: "owner" });
  owner = await ownerLogin({
    email: ownerRow.email!,
    password: ownerRow.password,
    ip: unique("ip"),
  });
  const staffRow = await createUser({ role: "staff", pin: "246802" });
  const device = await createDevice();
  staff = await pinLogin({
    userId: staffRow.id,
    pin: staffRow.pin,
    deviceToken: device.token,
    ip: unique("ip"),
  });
  catalog = await createCatalog();
});

afterAll(async () => {
  // Settings are shared by every test file.
  await setSettings(owner.user, before);
  await closeSql();
});

beforeEach(() => {
  resetAuthRateLimits();
  resetRecommendationRateLimits();
});

const BASE = "http://localhost:3000";
const request = (
  path: string,
  session: string,
  init: { method?: string; body?: unknown } = {},
) =>
  new NextRequest(`${BASE}${path}`, {
    method: init.method ?? "GET",
    headers: {
      host: new URL(BASE).host,
      origin: BASE,
      cookie: `${SESSION_COOKIE}=${session}`,
      ...(init.body !== undefined && { "content-type": "application/json" }),
    },
    ...(init.body !== undefined && { body: JSON.stringify(init.body) }),
  });

describe("weights (acceptance)", () => {
  // Americano in the cart: latte at confidence 0.30, croissant at 0.25.
  beforeAll(async () => {
    const { americano, latte, croissant } = catalog.items;
    const [run] = await getDb()
      .insert(schema.associationRuleRuns)
      .values({
        status: "succeeded",
        minSupport: "0.02",
        minConfidence: "0.15",
        minLift: "1.05",
      })
      .returning();
    await getDb()
      .insert(schema.associationRules)
      .values(
        [
          [latte.id, "0.30"],
          [croissant.id, "0.25"],
        ].map(([consequentId, confidence]) => ({
          runId: run!.id,
          antecedent: [americano.id],
          consequentId: consequentId!,
          support: "0.05",
          confidence: confidence!,
          lift: "2.0",
          isActive: true,
        })),
      );
    // Croissant costs Rp 2.000 to make: a margin of 89 %.
    const { id: flour } = await createIngredient(owner.user, {
      name: unique("Tepung"),
      kind: "raw",
      unit: "g",
      minStockQty: "0",
      isActive: true,
      opening: { quantity: "10000", totalCost: 20_000 },
    });
    await setRecipe(owner.user, croissant.id, [
      { ingredientId: flour, qty: "1000" },
    ]);
  });

  const ranking = async () =>
    (
      await suggestItems({
        clientSession: unique("weights"),
        itemIds: [catalog.items.americano.id],
      })
    ).map((s) => s.menuItemId);

  it("the promote weight lifts a promoted item", async () => {
    const { latte, croissant } = catalog.items;
    await getDb()
      .update(schema.menuItems)
      .set({ isPromoted: true })
      .where(eq(schema.menuItems.id, croissant.id));
    await setSettings(owner.user, {
      reco_promote_weight: 0,
      reco_margin_weight: 0,
      reco_max_items: 2,
    });
    expect(await ranking()).toEqual([latte.id, croissant.id]);
    // 0.25 × 1.5 = 0.375 > 0.30
    await setSettings(owner.user, { reco_promote_weight: 0.5 });
    expect(await ranking()).toEqual([croissant.id, latte.id]);
    await setSettings(owner.user, { reco_max_items: 1 });
    expect(await ranking()).toEqual([croissant.id]);
    await getDb()
      .update(schema.menuItems)
      .set({ isPromoted: false })
      .where(eq(schema.menuItems.id, croissant.id));
  });

  it("the margin weight lifts an item with a high margin", async () => {
    const { latte, croissant } = catalog.items;
    await setSettings(owner.user, {
      reco_promote_weight: 0,
      reco_margin_weight: 0,
      reco_max_items: 2,
    });
    expect(await ranking()).toEqual([latte.id, croissant.id]);
    // 0.25 × (1 + 0.25 × 0.89) ≈ 0.306 > 0.30
    await setSettings(owner.user, { reco_margin_weight: 0.25 });
    expect(await ranking()).toEqual([croissant.id, latte.id]);
  });
});

let queue = 7000;

async function paidOrder(
  item: "latte" | "croissant" | "americano",
  { voided = false }: { voided?: boolean } = {},
) {
  const menuItem = catalog.items[item];
  const paidAt = at("2032-05-09", "15:00");
  const [order] = await getDb()
    .insert(schema.orders)
    .values({
      publicToken: randomToken(16),
      businessDate: "2032-05-09",
      queueNumber: ++queue,
      channel: "counter",
      status: voided ? "voided" : "completed",
      createdBy: staff.user.userId,
      subtotal: menuItem.price,
      total: menuItem.price,
      paidAt,
      voidedAt: voided ? paidAt : null,
      voidedBy: voided ? owner.user.userId : null,
      voidReason: voided ? "Pesanan salah input" : null,
    })
    .returning({ id: schema.orders.id });
  await getDb().insert(schema.orderItems).values({
    orderId: order!.id,
    menuItemId: menuItem.id,
    nameSnapshot: menuItem.name,
    unitPrice: menuItem.price,
    quantity: 1,
    lineTotal: menuItem.price,
  });
  return order!.id;
}

describe("performance (acceptance)", () => {
  beforeAll(async () => {
    const event = (
      item: "latte" | "croissant" | "americano",
      action: "shown" | "accepted" | "rejected",
      createdAt: Date,
      orderId: string | null = null,
    ) => ({
      clientSession: "reco-report",
      itemId: catalog.items[item].id,
      source: "rule",
      action,
      orderId,
      createdAt,
    });
    const paid = await paidOrder("latte");
    const voided = await paidOrder("croissant", { voided: true });
    await getDb()
      .insert(schema.recommendationEvents)
      .values([
        // In the last 7 business days (4 to 10 May).
        event("latte", "shown", at("2032-05-09", "14:55")),
        event("latte", "shown", at("2032-05-08", "10:00")),
        event("latte", "shown", at("2032-05-04", "04:00")),
        event("latte", "accepted", at("2032-05-09", "14:56"), paid),
        event("croissant", "shown", at("2032-05-09", "14:57")),
        event("croissant", "accepted", at("2032-05-09", "14:58"), voided),
        event("americano", "shown", at("2032-05-10", "09:00")),
        event("americano", "rejected", at("2032-05-10", "09:01")),
        // 03:59 on 4 May is still 3 May's business day: 30 days only.
        event("latte", "shown", at("2032-05-04", "03:59")),
        event("croissant", "shown", at("2032-04-20", "12:00")),
      ]);
  });

  // docs/05 §6, run as written, between the two business-day starts.
  async function reference(start: Date, end: Date) {
    const rows = await getSql()<
      { item_id: string; shown: string; accepted: string }[]
    >`
      select e.item_id,
             count(*) filter (where e.action = 'shown')    as shown,
             count(*) filter (where e.action = 'accepted') as accepted,
             round(100.0 * count(*) filter (where e.action = 'accepted')
                   / nullif(count(*) filter (where e.action = 'shown'), 0), 1) as acceptance_pct
      from recommendation_events e
      where e.created_at >= ${start.toISOString()}::timestamptz
        and e.created_at < ${end.toISOString()}::timestamptz
      group by e.item_id
      order by accepted desc`;
    return rows;
  }

  it("matches the reference query for 7 and 30 days", async () => {
    for (const [period, from] of [
      ["7d", "2032-05-04"],
      ["30d", "2032-04-11"],
    ] as const) {
      const report = await getRecommendationReport(owner.user, {
        period,
        now: NOW,
      });
      expect(report.range).toEqual({ from, to: "2032-05-10" });
      const expected = await reference(
        at(from, "04:00"),
        at("2032-05-11", "04:00"),
      );
      expect(
        report.performance.map(({ itemId, shown, accepted }) => ({
          itemId,
          shown,
          accepted,
        })),
      ).toEqual(
        expect.arrayContaining(
          expected.map((row) => ({
            itemId: row.item_id,
            shown: Number(row.shown),
            accepted: Number(row.accepted),
          })),
        ),
      );
      expect(report.performance).toHaveLength(expected.length);
    }
  });

  it("orders by acceptance and counts revenue only from paid orders", async () => {
    const { latte, croissant, americano } = catalog.items;
    const report = await getRecommendationReport(owner.user, {
      period: "7d",
      now: NOW,
    });
    expect(report.performance).toEqual([
      {
        itemId: latte.id,
        name: latte.name,
        shown: 3,
        accepted: 1,
        percent: 33,
        revenue: latte.price,
      },
      {
        itemId: croissant.id,
        name: croissant.name,
        shown: 1,
        accepted: 1,
        percent: 100,
        revenue: 0, // the order was voided
      },
      {
        itemId: americano.id,
        name: americano.name,
        shown: 1,
        accepted: 0,
        percent: 0,
        revenue: 0,
      },
    ]);
  });

  it("lists active items, promoted first, with a margin only for a complete recipe", async () => {
    const { latte, croissant, inactive } = catalog.items;
    await getDb()
      .update(schema.menuItems)
      .set({ isPromoted: true })
      .where(eq(schema.menuItems.id, latte.id));
    const { items } = await getRecommendationReport(owner.user, {
      period: "7d",
      now: NOW,
    });
    const promoted = items.findIndex((item) => !item.isPromoted);
    expect(items.slice(0, promoted).every((item) => item.isPromoted)).toBe(
      true,
    );
    expect(items.slice(promoted).some((item) => item.isPromoted)).toBe(false);
    expect(items.find((item) => item.id === latte.id)).toMatchObject({
      isPromoted: true,
      marginPermille: null,
    });
    expect(items.find((item) => item.id === croissant.id)?.marginPermille).toBe(
      889,
    ); // (18.000 − 2.000) / 18.000
    expect(items.some((item) => item.id === inactive.id)).toBe(false);
    await getDb()
      .update(schema.menuItems)
      .set({ isPromoted: false })
      .where(eq(schema.menuItems.id, latte.id));
  });
});

describe("rules and runs", () => {
  it("matches the active rules and the latest run in the database", async () => {
    const [seededRun] = await getDb()
      .insert(schema.associationRuleRuns)
      .values({
        status: "succeeded",
        minSupport: "0.02",
        minConfidence: "0.15",
        minLift: "1.05",
        transactionsCount: 400,
        seededCount: 400,
      })
      .returning();
    const { americano, latte } = catalog.items;
    await getDb()
      .insert(schema.associationRules)
      .values({
        runId: seededRun!.id,
        antecedent: [americano.id, latte.id],
        consequentId: catalog.items.croissant.id,
        support: "0.089",
        confidence: "0.99999",
        lift: "1.62",
        isActive: true,
      });
    const { rules } = await getRecommendationReport(owner.user, {
      period: "7d",
      now: NOW,
    });

    const sql = getSql();
    const [count] = await sql<{ n: number }[]>`
      select count(*)::int as n from association_rules where is_active`;
    const top = await sql<{ id: string }[]>`
      select r.id from association_rules r
      join menu_items m on m.id = r.consequent_id
      where r.is_active
      order by r.confidence desc, r.lift desc, m.name, r.id
      limit 10`;
    const [latest] = await sql<{ id: string; status: string }[]>`
      select id, status from association_rule_runs
      order by started_at desc limit 1`;
    expect(rules.activeRules).toBe(count!.n);
    expect(rules.rules.map((rule) => rule.id)).toEqual(top.map((r) => r.id));
    expect(rules.seeded).toBe(true);
    expect(rules.lastRun?.status).toBe(latest!.status);
    // The strongest one is ours, with its names in order.
    expect(rules.rules[0]).toMatchObject({
      antecedent: [americano.name, latte.name],
      consequent: catalog.items.croissant.name,
      support: 0.089,
      confidence: 0.99999,
      lift: 1.62,
    });
    await getDb()
      .update(schema.associationRules)
      .set({ isActive: false })
      .where(eq(schema.associationRules.runId, seededRun!.id));
  });
});

describe("recalculateRules", () => {
  const summary = {
    status: "succeeded" as const,
    runId: null,
    baskets: 420,
    seeded: 400,
    rules: 12,
    note: "420 baskets (400 seeded), 12 rules",
  };

  it("runs the job, waits and audits the outcome", async () => {
    const result = await recalculateRules(owner.user, {
      launch: async () => summary,
    });
    expect(result).toEqual({
      status: "succeeded",
      baskets: 420,
      seeded: 400,
      rules: 12,
    });
    const [row] = await getDb()
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.action, "recommendation.run"),
          eq(schema.auditLogs.actorUserId, owner.user.userId),
        ),
      );
    expect(row?.metadata).toEqual(result);
  });

  it("reports a job that cannot run as failed", async () => {
    const result = await recalculateRules(owner.user, {
      launch: () => Promise.reject(new Error("no Python")),
    });
    expect(result).toEqual({
      status: "failed",
      baskets: 0,
      seeded: 0,
      rules: 0,
    });
  });

  it("is for the owner only", async () => {
    await expect(
      recalculateRules(staff.user, { launch: async () => summary }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    const response = await runPost(
      request("/api/owner/recommendations/run", staff.token, {
        method: "POST",
      }),
    );
    expect(response.status).toBe(403);
  });
});

describe("routes", () => {
  it("GET answers the report and checks the period", async () => {
    const ok = await reportGet(
      request("/api/owner/recommendations?period=30d", owner.token),
    );
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toBe("no-store");
    expect((await ok.json()).data.period).toBe("30d");
    const bad = await reportGet(
      request("/api/owner/recommendations?period=today", owner.token),
    );
    expect(bad.status).toBe(400);
    const staffGet = await reportGet(
      request("/api/owner/recommendations", staff.token),
    );
    expect(staffGet.status).toBe(403);
  });

  it("PUT settings saves recommendation keys only", async () => {
    const saved = await settingsPut(
      request("/api/owner/recommendations/settings", owner.token, {
        method: "PUT",
        body: { reco_min_orders: 250, reco_min_lift: 1.2 },
      }),
    );
    expect(saved.status).toBe(200);
    expect(await getRecoSettings()).toMatchObject({
      reco_min_orders: 250,
      reco_min_lift: 1.2,
    });
    for (const body of [
      { tax_rate_bps: 100 },
      { reco_max_items: 6 },
      { reco_min_support: 1.5 },
      { reco_min_orders: 2.5 },
    ]) {
      const refused = await settingsPut(
        request("/api/owner/recommendations/settings", owner.token, {
          method: "PUT",
          body,
        }),
      );
      expect(refused.status).toBe(400);
    }
    const staffPut = await settingsPut(
      request("/api/owner/recommendations/settings", staff.token, {
        method: "PUT",
        body: { reco_min_orders: 1 },
      }),
    );
    expect(staffPut.status).toBe(403);
    expect((await getRecoSettings()).reco_min_orders).toBe(250);
  });
});
