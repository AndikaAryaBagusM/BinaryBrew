import {
  and,
  arrayContained,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  max,
  sql,
} from "drizzle-orm";
import { type DbExecutor, getDb } from "@/db/client";
import {
  associationRuleRuns,
  associationRules,
  menuItems,
  orderItems,
  orders,
  recommendationEvents,
} from "@/db/schema";

// SQL only; rules live in service.ts.

export async function selectLatestRunStart(
  db: DbExecutor = getDb(),
): Promise<Date | null> {
  const [row] = await db
    .select({ startedAt: max(associationRuleRuns.startedAt) })
    .from(associationRuleRuns);
  return row?.startedAt ?? null;
}

// Active rules whose antecedent is a subset of the cart (Tech §10 step 1).
export async function selectActiveRules(
  cart: string[],
  db: DbExecutor = getDb(),
) {
  if (cart.length === 0) return [];
  const rows = await db
    .select({
      ruleId: associationRules.id,
      antecedent: associationRules.antecedent,
      consequentId: associationRules.consequentId,
      confidence: associationRules.confidence,
      lift: associationRules.lift,
    })
    .from(associationRules)
    .where(
      and(
        eq(associationRules.isActive, true),
        arrayContained(associationRules.antecedent, cart),
      ),
    );
  return rows.map((row) => ({
    ...row,
    confidence: Number(row.confidence),
    lift: Number(row.lift),
  }));
}

type EventValues = typeof recommendationEvents.$inferInsert;

export async function insertEvents(
  rows: EventValues[],
  db: DbExecutor = getDb(),
): Promise<number[]> {
  if (rows.length === 0) return [];
  const inserted = await db
    .insert(recommendationEvents)
    .values(rows)
    .returning({ id: recommendationEvents.id });
  return inserted.map((row) => row.id);
}

// "shown" events of this client not yet linked to an order.
export function selectOpenShownEvents(
  ids: number[],
  clientSession: string,
  db: DbExecutor = getDb(),
) {
  if (ids.length === 0) return Promise.resolve([]);
  return db
    .select({
      id: recommendationEvents.id,
      itemId: recommendationEvents.itemId,
      ruleId: recommendationEvents.ruleId,
      source: recommendationEvents.source,
      score: recommendationEvents.score,
      createdAt: recommendationEvents.createdAt,
    })
    .from(recommendationEvents)
    .where(
      and(
        inArray(recommendationEvents.id, ids),
        eq(recommendationEvents.clientSession, clientSession),
        eq(recommendationEvents.action, "shown"),
        isNull(recommendationEvents.orderId),
      ),
    )
    .orderBy(asc(recommendationEvents.id));
}

// The accepted or rejected event already logged for a shown one, if any.
export async function selectAnswer(
  shown: { itemId: string; createdAt: Date },
  clientSession: string,
  db: DbExecutor = getDb(),
) {
  const [row] = await db
    .select({ id: recommendationEvents.id })
    .from(recommendationEvents)
    .where(
      and(
        eq(recommendationEvents.clientSession, clientSession),
        eq(recommendationEvents.itemId, shown.itemId),
        inArray(recommendationEvents.action, ["accepted", "rejected"]),
        gte(recommendationEvents.createdAt, shown.createdAt),
        isNull(recommendationEvents.orderId),
      ),
    )
    .orderBy(asc(recommendationEvents.id))
    .limit(1);
  return row;
}

// Serialises the answers of one client, so a double tap logs one event.
export async function lockClientEvents(clientSession: string, db: DbExecutor) {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`reco:${clientSession}`}, 0))`,
  );
}

// Sets order_id once, when the order is created; the only change ever made
// to an event.
export async function linkEventsToOrder(
  ids: number[],
  clientSession: string,
  orderId: string,
  db: DbExecutor,
): Promise<number> {
  if (ids.length === 0) return 0;
  const rows = await db
    .update(recommendationEvents)
    .set({ orderId })
    .where(
      and(
        inArray(recommendationEvents.id, ids),
        eq(recommendationEvents.clientSession, clientSession),
        isNull(recommendationEvents.orderId),
      ),
    )
    .returning({ id: recommendationEvents.id });
  return rows.length;
}

// Recommendation performance (docs/05 §6; O-11 "Performa", P3-04, and summed
// for O-02, P3-03): per suggested item, the suggestions shown and accepted
// in the time range, and what the accepted items brought in: the lines of
// that item in the order the suggestion was linked to, if that order was
// paid and not voided (each line once, however often it was accepted).
export async function selectPerformance(
  range: { start: Date; end: Date },
  db: DbExecutor = getDb(),
) {
  const start = range.start.toISOString();
  const end = range.end.toISOString();
  const counts = await db
    .select({
      itemId: recommendationEvents.itemId,
      name: menuItems.name,
      shown: sql<string>`count(*) filter (where ${recommendationEvents.action} = 'shown')`,
      accepted: sql<string>`count(*) filter (where ${recommendationEvents.action} = 'accepted')`,
    })
    .from(recommendationEvents)
    .innerJoin(menuItems, eq(menuItems.id, recommendationEvents.itemId))
    .where(
      and(
        sql`${recommendationEvents.createdAt} >= ${start}::timestamptz`,
        sql`${recommendationEvents.createdAt} < ${end}::timestamptz`,
      ),
    )
    .groupBy(recommendationEvents.itemId, menuItems.name);
  const revenue = await db
    .select({
      itemId: orderItems.menuItemId,
      total: sql<string>`sum(${orderItems.lineTotal})::bigint`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(
      and(
        sql`${orders.paidAt} is not null`,
        sql`${orders.status} <> 'voided'`,
        sql`exists (
          select 1 from ${recommendationEvents}
          where ${recommendationEvents.orderId} = ${orderItems.orderId}
            and ${recommendationEvents.itemId} = ${orderItems.menuItemId}
            and ${recommendationEvents.action} = 'accepted'
            and ${recommendationEvents.createdAt} >= ${start}::timestamptz
            and ${recommendationEvents.createdAt} < ${end}::timestamptz
        )`,
      ),
    )
    .groupBy(orderItems.menuItemId);
  const byItem = new Map(revenue.map((row) => [row.itemId, Number(row.total)]));
  return counts.map((row) => ({
    itemId: row.itemId,
    name: row.name,
    shown: Number(row.shown),
    accepted: Number(row.accepted),
    revenue: byItem.get(row.itemId) ?? 0,
  }));
}

// O-11 banner (P3-04): the latest run, whatever its outcome.
export async function selectLatestRun(db: DbExecutor = getDb()) {
  const [row] = await db
    .select({
      id: associationRuleRuns.id,
      status: associationRuleRuns.status,
      startedAt: associationRuleRuns.startedAt,
      finishedAt: associationRuleRuns.finishedAt,
      baskets: associationRuleRuns.transactionsCount,
      seeded: associationRuleRuns.seededCount,
    })
    .from(associationRuleRuns)
    .orderBy(desc(associationRuleRuns.startedAt))
    .limit(1);
  return row ?? null;
}

// O-11 "Aturan teratas" (P3-04): how many rules are active, whether the run
// they come from used seeded or imported orders, and the strongest ones by
// confidence, then lift, with the item names (antecedent in stored order).
export async function selectActiveRuleSummary(
  limit: number,
  db: DbExecutor = getDb(),
) {
  const [summary] = await db
    .select({
      count: sql<string>`count(*)`,
      seeded: sql<boolean>`coalesce(bool_or(${associationRuleRuns.seededCount} > 0), false)`,
    })
    .from(associationRules)
    .innerJoin(
      associationRuleRuns,
      eq(associationRuleRuns.id, associationRules.runId),
    )
    .where(eq(associationRules.isActive, true));
  const rows = await db
    .select({
      id: associationRules.id,
      antecedent: sql<string[]>`array(
        select m.name from unnest(${associationRules.antecedent}) with ordinality as a(id, n)
        join ${menuItems} m on m.id = a.id
        order by a.n)`,
      consequent: menuItems.name,
      support: associationRules.support,
      confidence: associationRules.confidence,
      lift: associationRules.lift,
    })
    .from(associationRules)
    .innerJoin(menuItems, eq(menuItems.id, associationRules.consequentId))
    .where(eq(associationRules.isActive, true))
    .orderBy(
      desc(associationRules.confidence),
      desc(associationRules.lift),
      asc(menuItems.name),
      asc(associationRules.id),
    )
    .limit(limit);
  return {
    count: Number(summary!.count),
    seeded: summary!.seeded,
    rules: rows.map((row) => ({
      ...row,
      support: Number(row.support),
      confidence: Number(row.confidence),
      lift: Number(row.lift),
    })),
  };
}
