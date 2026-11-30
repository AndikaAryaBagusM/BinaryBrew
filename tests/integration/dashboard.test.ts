import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeSql, getDb, getSql } from "@/db/client";
import * as schema from "@/db/schema";
import { randomToken } from "@/lib/ids";
import { ownerLogin, pinLogin, type SessionUser } from "@/modules/auth/service";
import { getDashboard } from "@/modules/reports/service";
import { createDevice, createUser, unique } from "./auth-fixtures";
import { createCatalog } from "./menu-fixtures";

// P3-03 acceptance (FR-OW-06): the O-02 numbers match the docs/05 §6
// reference queries on known data. The orders sit on business days in 2031,
// away from every other test's "today"; `now` is noon of DAY.

afterAll(() => closeSql());

const DAY = "2031-03-10";
const NOW = new Date(`${DAY}T12:00:00+07:00`);
const at = (date: string, time: string) => new Date(`${date}T${time}:00+07:00`);

let owner: SessionUser;
let staff: SessionUser;
let catalog: Awaited<ReturnType<typeof createCatalog>>;
let queue = 9000;
const ids: Record<string, string> = {};

type Line = { item: "latte" | "americano" | "croissant"; quantity: number };

async function order(
  key: string,
  values: {
    date?: string;
    paid?: string | null; // shop time "HH:MM"; null = unpaid
    channel: "self_order" | "counter";
    lines: Line[];
    voided?: boolean;
    seed?: boolean;
  },
) {
  const date = values.date ?? DAY;
  const lines = values.lines.map((line) => {
    const item = catalog.items[line.item];
    return { ...line, item, lineTotal: item.price * line.quantity };
  });
  const total = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const paidAt = values.paid === null ? null : at(date, values.paid ?? "12:00");
  const [row] = await getDb()
    .insert(schema.orders)
    .values({
      publicToken: randomToken(16),
      businessDate: date,
      queueNumber: paidAt ? ++queue : null,
      channel: values.channel,
      status: values.voided
        ? "voided"
        : paidAt
          ? "completed"
          : "awaiting_payment",
      qrTokenId: values.channel === "self_order" ? catalog.qr.id : null,
      createdBy: values.channel === "counter" ? staff.userId : null,
      subtotal: total,
      total,
      paidAt,
      voidedAt: values.voided ? paidAt : null,
      voidedBy: values.voided ? owner.userId : null,
      voidReason: values.voided ? "Pesanan salah input" : null,
      isSeed: values.seed ?? false,
      createdAt: paidAt ?? at(date, "12:00"),
    })
    .returning({ id: schema.orders.id });
  await getDb()
    .insert(schema.orderItems)
    .values(
      lines.map((line, position) => ({
        orderId: row!.id,
        menuItemId: line.item.id,
        nameSnapshot: line.item.name,
        unitPrice: line.item.price,
        quantity: line.quantity,
        lineTotal: line.lineTotal,
        position,
      })),
    );
  ids[key] = row!.id;
  return { id: row!.id, total };
}

async function event(
  item: "latte" | "americano" | "croissant",
  action: "shown" | "accepted" | "rejected",
  createdAt: Date,
  orderKey?: string,
) {
  await getDb()
    .insert(schema.recommendationEvents)
    .values({
      clientSession: "dashboard-test",
      itemId: catalog.items[item].id,
      source: "promoted",
      action,
      orderId: orderKey ? ids[orderKey] : null,
      createdAt,
    });
}

beforeAll(async () => {
  const ownerRow = await createUser({ role: "owner" });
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
  catalog = await createCatalog();

  // DAY: five sales, one voided, one unpaid.
  await order("a", {
    paid: "18:10",
    channel: "self_order",
    lines: [{ item: "latte", quantity: 2 }],
  });
  await order("b", {
    paid: "18:40",
    channel: "self_order",
    lines: [{ item: "americano", quantity: 1 }],
  });
  await order("c", {
    paid: "19:05",
    channel: "counter",
    lines: [{ item: "croissant", quantity: 1 }],
  });
  const manual = await order("d", {
    paid: "20:30",
    channel: "counter",
    lines: [{ item: "latte", quantity: 1 }],
  });
  await order("e", {
    paid: "09:15",
    channel: "counter",
    lines: [{ item: "americano", quantity: 1 }],
  });
  await order("voided", {
    paid: "19:30",
    channel: "counter",
    lines: [{ item: "latte", quantity: 5 }],
    voided: true,
  });
  await order("unpaid", {
    paid: null,
    channel: "self_order",
    lines: [{ item: "croissant", quantity: 4 }],
  });
  // A late sale, outside opening hours: the chart widens to it.
  await order("late", {
    paid: "23:30",
    channel: "counter",
    lines: [{ item: "croissant", quantity: 1 }],
  });
  // Earlier in the 7 and 30 day windows.
  await order("seeded", {
    date: "2031-03-07",
    paid: "10:00",
    channel: "counter",
    lines: [{ item: "croissant", quantity: 3 }],
    seed: true,
  });
  await order("old", {
    date: "2031-02-28",
    paid: "15:00",
    channel: "self_order",
    lines: [{ item: "latte", quantity: 1 }],
  });

  await getDb()
    .insert(schema.payments)
    .values({
      orderId: ids.d!,
      method: "qris_static_manual",
      status: "paid",
      amount: manual.total,
      paidAt: at(DAY, "20:30"),
      confirmedBy: owner.userId,
      manualReference: "MUTASI-1",
    });
  await getDb()
    .insert(schema.payments)
    .values({
      orderId: ids.a!,
      method: "qris_dynamic",
      status: "paid",
      amount: 2 * catalog.items.latte.price,
      provider: "mock",
      paidAt: at(DAY, "18:10"),
    });

  // Suggestions during DAY's business day (from 04:00 to 04:00 next day).
  for (const item of ["latte", "croissant", "americano", "latte"] as const) {
    await event(item, "shown", at(DAY, "18:00"));
  }
  await event("latte", "accepted", at(DAY, "18:05"), "a");
  await event("croissant", "accepted", at(DAY, "19:25"), "voided");
  await event("americano", "rejected", at(DAY, "18:35"));
  // Before DAY began (03:59) and in the 7 days.
  await event("croissant", "shown", at(DAY, "03:59"));
  await event(
    "croissant",
    "accepted",
    new Date(at(DAY, "03:59").getTime() + 1),
  );
});

// docs/05 §6, run as written.
async function reference(range: { from: string; to: string }) {
  const sql = getSql();
  const best = await sql<{ item: string; qty: string; revenue: string }[]>`
    select oi.name_snapshot as item, sum(oi.quantity) as qty, sum(oi.line_total)::bigint as revenue
    from order_items oi
    join orders o on o.id = oi.order_id
    where o.paid_at is not null and o.status <> 'voided'
      and o.business_date between ${range.from} and ${range.to}
    group by oi.name_snapshot
    order by qty desc
    limit 10`;
  const hours = await sql<{ hour_of_day: number; orders: string }[]>`
    select extract(hour from o.paid_at at time zone 'Asia/Jakarta')::int as hour_of_day,
           count(*) as orders
    from orders o
    where o.paid_at is not null and o.status <> 'voided'
      and o.business_date between ${range.from} and ${range.to}
    group by 1
    order by 1`;
  return {
    best: best.map((row) => ({ name: row.item, quantity: Number(row.qty) })),
    hours: hours.map((row) => ({
      hour: row.hour_of_day,
      orders: Number(row.orders),
    })),
  };
}

async function referenceAcceptance(start: Date, end: Date) {
  const rows = await getSql()<{ shown: string; accepted: string }[]>`
    select e.item_id,
           count(*) filter (where e.action = 'shown')    as shown,
           count(*) filter (where e.action = 'accepted') as accepted
    from recommendation_events e
    where e.created_at >= ${start.toISOString()}::timestamptz
      and e.created_at < ${end.toISOString()}::timestamptz
    group by e.item_id`;
  return {
    shown: rows.reduce((sum, row) => sum + Number(row.shown), 0),
    accepted: rows.reduce((sum, row) => sum + Number(row.accepted), 0),
  };
}

describe("getDashboard (O-02)", () => {
  it("adds up today's paid, not voided orders", async () => {
    const dashboard = await getDashboard(owner, { period: "today", now: NOW });
    expect(dashboard.range).toEqual({ from: DAY, to: DAY });
    const price = catalog.items;
    const revenue =
      3 * price.latte.price +
      2 * price.americano.price +
      2 * price.croissant.price;
    expect(dashboard.sales).toEqual({
      orders: 6,
      revenue,
      average: Math.floor(revenue / 6 + 0.5),
    });
    expect(dashboard.selfOrder).toEqual({
      orders: 2,
      percent: 33,
      targetPct: 60,
    });
    expect(dashboard.peak).toEqual({
      start: 18,
      end: 21,
      orders: 4,
      percent: 67,
    });
    expect(dashboard.seeded).toBe(false);
    expect(dashboard.manualConfirmations).toBe(1);
  });

  it("matches the reference queries for best sellers and hours", async () => {
    for (const period of ["today", "7d", "30d"] as const) {
      const dashboard = await getDashboard(owner, { period, now: NOW });
      const expected = await reference(dashboard.range);
      expect(dashboard.bestSeller).toEqual(expected.best[0]);
      expect(dashboard.perHour.filter((entry) => entry.orders > 0)).toEqual(
        expected.hours,
      );
      const total = expected.hours.reduce((sum, row) => sum + row.orders, 0);
      expect(dashboard.sales.orders).toBe(total);
    }
    // Latte 3 today (croissant and americano 2); with the seeded day,
    // croissant's 2 + 3 lead.
    expect(
      (await getDashboard(owner, { period: "today", now: NOW })).bestSeller,
    ).toEqual({ name: catalog.items.latte.name, quantity: 3 });
    expect(
      (await getDashboard(owner, { period: "7d", now: NOW })).bestSeller,
    ).toEqual({ name: catalog.items.croissant.name, quantity: 5 });
  });

  it("charts opening hours and any hour outside them", async () => {
    const { perHour } = await getDashboard(owner, {
      period: "today",
      now: NOW,
    });
    expect(perHour.map((entry) => entry.hour)).toEqual(
      Array.from({ length: 17 }, (_, index) => 7 + index),
    );
    expect(perHour.find((entry) => entry.hour === 23)!.orders).toBe(1);
  });

  it("counts the suggestions shown in the business days and what was accepted", async () => {
    const today = await getDashboard(owner, { period: "today", now: NOW });
    const start = at(DAY, "04:00");
    const end = at("2031-03-11", "04:00");
    expect(await referenceAcceptance(start, end)).toEqual({
      shown: 4,
      accepted: 2,
    });
    expect(today.recommendations).toEqual({
      shown: 4,
      accepted: 2,
      percent: 50,
      // The voided order's croissant brought nothing.
      revenue: 2 * catalog.items.latte.price,
    });
    const week = await getDashboard(owner, { period: "7d", now: NOW });
    expect(week.recommendations).toMatchObject({ shown: 5, accepted: 3 });
  });

  it("marks a period with seeded or imported orders", async () => {
    expect((await getDashboard(owner, { period: "7d", now: NOW })).seeded).toBe(
      true,
    );
    const month = await getDashboard(owner, { period: "30d", now: NOW });
    expect(month.range).toEqual({ from: "2031-02-09", to: DAY });
    expect(month.sales.orders).toBe(8);
  });

  it("is empty for a day without orders", async () => {
    const dashboard = await getDashboard(owner, {
      period: "today",
      now: new Date("2031-06-01T12:00:00+07:00"),
    });
    expect(dashboard).toMatchObject({
      sales: { orders: 0, revenue: 0, average: null },
      selfOrder: { orders: 0, percent: null },
      peak: null,
      bestSeller: null,
      recommendations: { shown: 0, accepted: 0, percent: null, revenue: 0 },
      manualConfirmations: 0,
      seeded: false,
    });
    expect(dashboard.perHour).toHaveLength(15);
  });

  it("is for the owner only", async () => {
    await expect(
      getDashboard(staff, { period: "today", now: NOW }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      getDashboard(null, { period: "today", now: NOW }),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });
});
