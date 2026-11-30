import { and, asc, count, desc, eq, gt, inArray, lte, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { type DbExecutor, getDb } from "@/db/client";
import {
  orderItemModifiers,
  orderItems,
  orders,
  qrTokens,
  queueCounters,
  users,
} from "@/db/schema";

// SQL only; rules live in service.ts.

const createdOrderColumns = {
  id: orders.id,
  publicToken: orders.publicToken,
  status: orders.status,
  subtotal: orders.subtotal,
  serviceCharge: orders.serviceCharge,
  taxAmount: orders.taxAmount,
  total: orders.total,
  expiresAt: orders.expiresAt,
};

// Serialises order creation per browser until the transaction ends, so the
// open-order cap and the idempotency check cannot race (Schema §5.1 step 2).
export async function lockClientSession(clientSession: string, db: DbExecutor) {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${clientSession}, 0))`,
  );
}

export async function selectByIdempotencyKey(
  clientSession: string,
  idempotencyKey: string,
  db: DbExecutor,
) {
  const [row] = await db
    .select(createdOrderColumns)
    .from(orders)
    .where(
      and(
        eq(orders.clientSession, clientSession),
        eq(orders.idempotencyKey, idempotencyKey),
      ),
    );
  return row;
}

// Unpaid orders whose payment time has not passed yet.
export async function countOpenOrders(
  clientSession: string,
  now: Date,
  db: DbExecutor,
): Promise<number> {
  const [row] = await db
    .select({ open: count() })
    .from(orders)
    .where(
      and(
        eq(orders.clientSession, clientSession),
        eq(orders.status, "awaiting_payment"),
        gt(orders.expiresAt, now),
      ),
    );
  return row?.open ?? 0;
}

export async function insertOrder(
  values: typeof orders.$inferInsert,
  db: DbExecutor,
) {
  const [row] = await db
    .insert(orders)
    .values(values)
    .returning(createdOrderColumns);
  return row!;
}

export async function insertOrderItems(
  values: (typeof orderItems.$inferInsert)[],
  db: DbExecutor,
) {
  if (values.length > 0) await db.insert(orderItems).values(values);
}

export async function insertOrderItemModifiers(
  values: (typeof orderItemModifiers.$inferInsert)[],
  db: DbExecutor,
) {
  if (values.length > 0) await db.insert(orderItemModifiers).values(values);
}

export async function lockOrder(id: string, db: DbExecutor) {
  const [row] = await db
    .select({
      id: orders.id,
      status: orders.status,
      channel: orders.channel,
      businessDate: orders.businessDate,
      total: orders.total,
      queueNumber: orders.queueNumber,
    })
    .from(orders)
    .where(eq(orders.id, id))
    .for("update");
  return row;
}

// Void (P3-01, Schema §5.4 step 3). The caller holds the order lock.
export async function markOrderVoided(
  id: string,
  values: { userId: string; reason: string; now: Date },
  db: DbExecutor,
) {
  await db
    .update(orders)
    .set({
      status: "voided",
      voidedAt: values.now,
      voidedBy: values.userId,
      voidReason: values.reason,
      updatedAt: values.now,
    })
    .where(eq(orders.id, id));
}

const voider = alias(users, "voider");

// O-12: every order of one business day, newest first.
export function selectOrdersOfDay(day: string, db: DbExecutor = getDb()) {
  return db
    .select({
      id: orders.id,
      queueNumber: orders.queueNumber,
      status: orders.status,
      channel: orders.channel,
      table: qrTokens.label,
      createdByName: users.name,
      total: orders.total,
      createdAt: orders.createdAt,
      paidAt: orders.paidAt,
    })
    .from(orders)
    .leftJoin(qrTokens, eq(qrTokens.id, orders.qrTokenId))
    .leftJoin(users, eq(users.id, orders.createdBy))
    .where(eq(orders.businessDate, day))
    .orderBy(desc(orders.createdAt), desc(orders.id))
    .limit(1000);
}

// S-04, S-06: the order with its table label (also of a rotated code) and the
// name of the user who took it at the Counter.
export async function selectCounterOrder(id: string, db: DbExecutor = getDb()) {
  const [row] = await db
    .select({
      id: orders.id,
      publicToken: orders.publicToken,
      queueNumber: orders.queueNumber,
      status: orders.status,
      channel: orders.channel,
      table: qrTokens.label,
      createdByName: users.name,
      subtotal: orders.subtotal,
      serviceCharge: orders.serviceCharge,
      taxAmount: orders.taxAmount,
      taxInclusive: orders.taxInclusive,
      total: orders.total,
      createdAt: orders.createdAt,
      expiresAt: orders.expiresAt,
      paidAt: orders.paidAt,
      preparingAt: orders.preparingAt,
      readyAt: orders.readyAt,
      completedAt: orders.completedAt,
      voidedAt: orders.voidedAt,
      voidReason: orders.voidReason,
      voidedByName: voider.name,
    })
    .from(orders)
    .leftJoin(qrTokens, eq(qrTokens.id, orders.qrTokenId))
    .leftJoin(users, eq(users.id, orders.createdBy))
    .leftJoin(voider, eq(voider.id, orders.voidedBy))
    .where(eq(orders.id, id));
  return row;
}

export async function selectOrderMenuItemIds(orderId: string, db: DbExecutor) {
  const rows = await db
    .select({ menuItemId: orderItems.menuItemId })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));
  return rows.map((row) => row.menuItemId);
}

// Stock deduction at payment (P2-04): each line with the ingredient deltas
// its options had when the order was placed (order_item_modifiers snapshot).
export async function selectOrderLinesForStock(
  orderId: string,
  db: DbExecutor,
) {
  const lines = await db
    .select({
      id: orderItems.id,
      menuItemId: orderItems.menuItemId,
      quantity: orderItems.quantity,
    })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId))
    .orderBy(asc(orderItems.position));
  const modifiers =
    lines.length === 0
      ? []
      : await db
          .select({
            orderItemId: orderItemModifiers.orderItemId,
            ingredientDeltas: orderItemModifiers.ingredientDeltas,
          })
          .from(orderItemModifiers)
          .where(
            inArray(
              orderItemModifiers.orderItemId,
              lines.map((line) => line.id),
            ),
          );
  return lines.map((line) => ({
    ...line,
    deltas: modifiers
      .filter((row) => row.orderItemId === line.id)
      .flatMap(
        (row) =>
          row.ingredientDeltas as { ingredientId: string; qtyDelta: string }[],
      ),
  }));
}

export async function setUnitCogs(
  lines: { id: string; unitCogs: number | null }[],
  db: DbExecutor,
) {
  for (const line of lines) {
    if (line.unitCogs === null) continue;
    await db
      .update(orderItems)
      .set({ unitCogs: line.unitCogs })
      .where(eq(orderItems.id, line.id));
  }
}

// next_queue_number() locks the day's counter row until commit, so parallel
// payments get unique, gapless numbers (BR-04).
export async function markOrderPaid(
  id: string,
  businessDate: string,
  now: Date,
  db: DbExecutor,
): Promise<number> {
  const [row] = await db
    .update(orders)
    .set({
      status: "paid",
      paidAt: now,
      queueNumber: sql`next_queue_number(${businessDate}::date)`,
      updatedAt: now,
    })
    .where(eq(orders.id, id))
    .returning({ queueNumber: orders.queueNumber });
  return row!.queueNumber!;
}

// Delivered to listeners when the transaction commits (Tech §7).
export async function notifyOrderEvents(payload: object, db: DbExecutor) {
  await db.execute(
    sql`select pg_notify('order_events', ${JSON.stringify(payload)})`,
  );
}

// The order behind a status link, with its table's QR token while that code
// is still active.
export async function selectByPublicToken(
  publicToken: string,
  db: DbExecutor = getDb(),
) {
  const [row] = await db
    .select({
      id: orders.id,
      publicToken: orders.publicToken,
      status: orders.status,
      queueNumber: orders.queueNumber,
      createdAt: orders.createdAt,
      paidAt: orders.paidAt,
      expiresAt: orders.expiresAt,
      subtotal: orders.subtotal,
      serviceCharge: orders.serviceCharge,
      taxAmount: orders.taxAmount,
      taxInclusive: orders.taxInclusive,
      total: orders.total,
      qrToken: qrTokens.token,
    })
    .from(orders)
    .leftJoin(
      qrTokens,
      and(eq(qrTokens.id, orders.qrTokenId), eq(qrTokens.isActive, true)),
    )
    .where(eq(orders.publicToken, publicToken));
  return row;
}

export async function selectOrderLines(
  orderId: string,
  db: DbExecutor = getDb(),
) {
  return (await selectLinesOfOrders([orderId], db)).get(orderId) ?? [];
}

type OrderLine = {
  name: string;
  quantity: number;
  lineTotal: number;
  options: string[];
};

// Lines of several orders in two queries, by order id.
export async function selectLinesOfOrders(
  orderIds: string[],
  db: DbExecutor = getDb(),
): Promise<Map<string, OrderLine[]>> {
  const lines = new Map<string, OrderLine[]>();
  if (orderIds.length === 0) return lines;
  const items = await db
    .select({
      id: orderItems.id,
      orderId: orderItems.orderId,
      name: orderItems.nameSnapshot,
      quantity: orderItems.quantity,
      lineTotal: orderItems.lineTotal,
    })
    .from(orderItems)
    .where(inArray(orderItems.orderId, orderIds))
    .orderBy(asc(orderItems.position), asc(orderItems.id));
  const options =
    items.length === 0
      ? []
      : await db
          .select({
            orderItemId: orderItemModifiers.orderItemId,
            name: orderItemModifiers.optionNameSnapshot,
          })
          .from(orderItemModifiers)
          .where(
            inArray(
              orderItemModifiers.orderItemId,
              items.map((item) => item.id),
            ),
          )
          .orderBy(
            asc(orderItemModifiers.position),
            asc(orderItemModifiers.id),
          );
  for (const { id, orderId, ...item } of items) {
    const line = {
      ...item,
      options: options.filter((o) => o.orderItemId === id).map((o) => o.name),
    };
    const list = lines.get(orderId);
    if (list) list.push(line);
    else lines.set(orderId, [line]);
  }
  return lines;
}

export async function lockByPublicToken(publicToken: string, db: DbExecutor) {
  const [row] = await db
    .select({ id: orders.id, status: orders.status, channel: orders.channel })
    .from(orders)
    .where(eq(orders.publicToken, publicToken))
    .for("update");
  return row;
}

export async function markOrderExpired(id: string, now: Date, db: DbExecutor) {
  await db
    .update(orders)
    .set({ status: "expired", updatedAt: now })
    .where(eq(orders.id, id));
}

// Sweep (Schema §5.3): unpaid orders whose payment time has passed.
export async function selectOverdueOrderIds(now: Date, db: DbExecutor) {
  const rows = await db
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(eq(orders.status, "awaiting_payment"), lte(orders.expiresAt, now)),
    )
    .orderBy(asc(orders.expiresAt));
  return rows.map((row) => row.id);
}

// Locks the order only if it is still overdue and nobody else holds it (a
// payment in progress); otherwise returns nothing.
export async function lockOverdueOrder(id: string, now: Date, db: DbExecutor) {
  const [row] = await db
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(
        eq(orders.id, id),
        eq(orders.status, "awaiting_payment"),
        lte(orders.expiresAt, now),
      ),
    )
    .for("update", { skipLocked: true });
  return row;
}

// One statement, so each row is locked and its status checked again before
// it changes.
export async function markReadyOrdersCompleted(
  readyBefore: Date,
  now: Date,
  db: DbExecutor,
) {
  return db
    .update(orders)
    .set({ status: "completed", completedAt: now, updatedAt: now })
    .where(and(eq(orders.status, "ready"), lte(orders.readyAt, readyBefore)))
    .returning({ id: orders.id, queueNumber: orders.queueNumber });
}

// The Counter queue (FR-QF-02): paid orders not yet collected, oldest
// payment first.
export async function selectCounterQueue(db: DbExecutor = getDb()) {
  return db
    .select({
      id: orders.id,
      queueNumber: orders.queueNumber,
      status: orders.status,
      channel: orders.channel,
      paidAt: orders.paidAt,
      preparingAt: orders.preparingAt,
      readyAt: orders.readyAt,
    })
    .from(orders)
    .where(inArray(orders.status, ["paid", "preparing", "ready"]))
    .orderBy(asc(orders.paidAt), asc(orders.id));
}

// T-01: queue numbers only. Preparing oldest first; Ready newest first, so a
// number that just became ready is never hidden behind "+N".
export async function selectBoardNumbers(db: DbExecutor = getDb()) {
  const [preparing, ready] = await Promise.all([
    db
      .select({ queueNumber: orders.queueNumber })
      .from(orders)
      .where(eq(orders.status, "preparing"))
      .orderBy(asc(orders.preparingAt), asc(orders.id)),
    db
      .select({ queueNumber: orders.queueNumber })
      .from(orders)
      .where(eq(orders.status, "ready"))
      .orderBy(desc(orders.readyAt), desc(orders.id)),
  ]);
  return { preparing, ready };
}

const stampColumn = {
  preparing: "preparingAt",
  ready: "readyAt",
  completed: "completedAt",
} as const;

// The caller holds the order lock and has checked the step (Schema §5.3).
export async function setOrderStatus(
  id: string,
  status: keyof typeof stampColumn,
  now: Date,
  db: DbExecutor,
) {
  const [row] = await db
    .update(orders)
    .set({ status, [stampColumn[status]]: now, updatedAt: now })
    .where(eq(orders.id, id))
    .returning({ queueNumber: orders.queueNumber });
  return row!.queueNumber;
}

// Order history (FR-RC-07): seeded and imported orders, marked by their
// client_session.

export function selectSessionOrders(clientSession: string, db: DbExecutor) {
  return db
    .select({
      id: orders.id,
      businessDate: orders.businessDate,
      idempotencyKey: orders.idempotencyKey,
    })
    .from(orders)
    .where(eq(orders.clientSession, clientSession));
}

// Order items cascade; recommendation events keep their row without it.
export async function deleteOrders(ids: string[], db: DbExecutor) {
  if (ids.length > 0) await db.delete(orders).where(inArray(orders.id, ids));
}

// The next `count` queue numbers of the day in one step, like
// next_queue_number(); returns the first.
export async function reserveQueueNumbers(
  businessDate: string,
  count: number,
  db: DbExecutor,
): Promise<number> {
  const [row] = await db
    .insert(queueCounters)
    .values({ businessDate, lastNumber: count })
    .onConflictDoUpdate({
      target: queueCounters.businessDate,
      set: { lastNumber: sql`${queueCounters.lastNumber} + ${count}` },
    })
    .returning({ lastNumber: queueCounters.lastNumber });
  return row!.lastNumber - count + 1;
}

// After deleting orders: each day's counter goes back to the highest number
// still in use, so a new seed starts again at 1.
export async function rewindQueueCounters(dates: string[], db: DbExecutor) {
  if (dates.length === 0) return;
  await db
    .update(queueCounters)
    .set({
      lastNumber: sql`coalesce((select max(${orders.queueNumber}) from ${orders} where ${orders.businessDate} = ${queueCounters.businessDate}), 0)`,
    })
    .where(inArray(queueCounters.businessDate, dates));
}

// Bulk inserts stay well under the 65,535 bind parameters of one statement.
const INSERT_CHUNK = 1000;

// P2-06 HPP report: sales per item over business dates, paid and not voided.
export async function selectSalesByItem(
  range: { from: string; to: string },
  db: DbExecutor,
) {
  const rows = await db
    .select({
      menuItemId: orderItems.menuItemId,
      quantity: sql<string>`sum(${orderItems.quantity})`,
      revenue: sql<string>`sum(${orderItems.lineTotal})`,
      cogs: sql<string>`coalesce(sum(${orderItems.unitCogs} * ${orderItems.quantity}), 0)`,
      uncostedQuantity: sql<string>`coalesce(sum(${orderItems.quantity}) filter (where ${orderItems.unitCogs} is null), 0)`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(
      and(
        sql`${orders.paidAt} is not null`,
        sql`${orders.status} <> 'voided'`,
        sql`${orders.businessDate} between ${range.from} and ${range.to}`,
      ),
    )
    .groupBy(orderItems.menuItemId);
  return rows.map((row) => ({
    menuItemId: row.menuItemId,
    quantity: Number(row.quantity),
    revenue: Number(row.revenue),
    cogs: Number(row.cogs),
    uncostedQuantity: Number(row.uncostedQuantity),
  }));
}

export async function selectFirstSaleDate(db: DbExecutor) {
  const [row] = await db
    .select({ first: sql<string | null>`min(${orders.businessDate})` })
    .from(orders)
    .where(sql`${orders.paidAt} is not null`);
  return row?.first ?? null;
}

export async function insertOrderBatch(
  orderValues: (typeof orders.$inferInsert)[],
  itemValues: (typeof orderItems.$inferInsert)[],
  db: DbExecutor,
) {
  for (let start = 0; start < orderValues.length; start += INSERT_CHUNK) {
    await db
      .insert(orders)
      .values(orderValues.slice(start, start + INSERT_CHUNK));
  }
  for (let start = 0; start < itemValues.length; start += INSERT_CHUNK) {
    await db
      .insert(orderItems)
      .values(itemValues.slice(start, start + INSERT_CHUNK));
  }
}

// --- Owner dashboard (P3-03, docs/05 §6 reference queries) ---

// Paid, not voided, with a business date in the range (both ends included).
const soldIn = (range: { from: string; to: string }) =>
  and(
    sql`${orders.paidAt} is not null`,
    sql`${orders.status} <> 'voided'`,
    sql`${orders.businessDate} between ${range.from} and ${range.to}`,
  );

export async function selectPeriodSummary(
  range: { from: string; to: string },
  db: DbExecutor = getDb(),
) {
  const [row] = await db
    .select({
      orders: sql<string>`count(*)`,
      revenue: sql<string>`coalesce(sum(${orders.total}), 0)::bigint`,
      selfOrder: sql<string>`count(*) filter (where ${orders.channel} = 'self_order')`,
      seeded: sql<boolean>`coalesce(bool_or(${orders.isSeed}), false)`,
    })
    .from(orders)
    .where(soldIn(range));
  return {
    orders: Number(row!.orders),
    revenue: Number(row!.revenue),
    selfOrder: Number(row!.selfOrder),
    seeded: row!.seeded,
  };
}

// Orders per hour of the day they were paid, shop time.
export async function selectOrdersPerHour(
  range: { from: string; to: string },
  db: DbExecutor = getDb(),
) {
  const hour = sql<number>`extract(hour from ${orders.paidAt} at time zone 'Asia/Jakarta')::int`;
  const rows = await db
    .select({ hour, orders: sql<string>`count(*)` })
    .from(orders)
    .where(soldIn(range))
    .groupBy(hour)
    .orderBy(hour);
  return rows.map((row) => ({
    hour: Number(row.hour),
    orders: Number(row.orders),
  }));
}

// By the name on the order line, most sold first; then more revenue, then
// by name, so a tie always reads the same.
export async function selectBestSellers(
  range: { from: string; to: string },
  limit: number,
  db: DbExecutor = getDb(),
) {
  const quantity = sql<string>`sum(${orderItems.quantity})`;
  const revenue = sql<string>`sum(${orderItems.lineTotal})::bigint`;
  const rows = await db
    .select({ name: orderItems.nameSnapshot, quantity, revenue })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(soldIn(range))
    .groupBy(orderItems.nameSnapshot)
    .orderBy(desc(quantity), desc(revenue), asc(orderItems.nameSnapshot))
    .limit(limit);
  return rows.map((row) => ({
    name: row.name,
    quantity: Number(row.quantity),
    revenue: Number(row.revenue),
  }));
}
