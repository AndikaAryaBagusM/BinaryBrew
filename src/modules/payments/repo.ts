import { and, desc, eq, inArray, type SQL, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { type DbExecutor, getDb } from "@/db/client";
import { orders, paymentEvents, payments, refunds, users } from "@/db/schema";

// SQL only; rules live in service.ts.

const chargeColumns = {
  id: payments.id,
  orderId: payments.orderId,
  method: payments.method,
  status: payments.status,
  amount: payments.amount,
  provider: payments.provider,
  providerRef: payments.providerRef,
  qrString: payments.qrString,
  expiresAt: payments.expiresAt,
  paidAt: payments.paidAt,
  manualReference: payments.manualReference,
};

export async function selectLatestPayment(
  orderId: string,
  db: DbExecutor = getDb(),
) {
  const [row] = await db
    .select(chargeColumns)
    .from(payments)
    .where(eq(payments.orderId, orderId))
    .orderBy(desc(payments.createdAt))
    .limit(1);
  return row;
}

// The latest payment of each order (O-12 list).
export function selectLatestPayments(
  orderIds: string[],
  db: DbExecutor = getDb(),
) {
  if (orderIds.length === 0) return Promise.resolve([]);
  return db
    .selectDistinctOn([payments.orderId], chargeColumns)
    .from(payments)
    .where(inArray(payments.orderId, orderIds))
    .orderBy(payments.orderId, desc(payments.createdAt), desc(payments.id));
}

export async function selectPaymentById(id: string, db: DbExecutor = getDb()) {
  const [row] = await db
    .select(chargeColumns)
    .from(payments)
    .where(eq(payments.id, id));
  return row;
}

export async function selectPaymentByRef(
  provider: string,
  providerRef: string,
  db: DbExecutor,
) {
  const [row] = await db
    .select(chargeColumns)
    .from(payments)
    .where(
      and(
        eq(payments.provider, provider),
        eq(payments.providerRef, providerRef),
      ),
    );
  return row;
}

// Called with the order already locked, so rows lock orders → payments.
export async function lockPayment(id: string, db: DbExecutor) {
  const [row] = await db
    .select(chargeColumns)
    .from(payments)
    .where(eq(payments.id, id))
    .for("update");
  return row!;
}

// Undefined when the order already has a live payment
// (payments_one_live_per_order) or the reference exists.
export async function insertPayment(
  values: typeof payments.$inferInsert,
  db: DbExecutor = getDb(),
) {
  const [row] = await db
    .insert(payments)
    .values(values)
    .onConflictDoNothing()
    .returning(chargeColumns);
  return row;
}

export async function markPaymentPaid(id: string, now: Date, db: DbExecutor) {
  await db
    .update(payments)
    .set({ status: "paid", paidAt: now, updatedAt: now })
    .where(eq(payments.id, id));
}

// Undefined when (provider, event_id) was received before.
export async function insertPaymentEvent(
  values: {
    provider: string;
    eventId: string;
    payload: unknown;
    receivedAt: Date;
  },
  db: DbExecutor,
) {
  const [row] = await db
    .insert(paymentEvents)
    .values(values)
    .onConflictDoNothing()
    .returning({ id: paymentEvents.id });
  return row;
}

export async function markEventProcessed(
  id: number,
  outcome: string,
  now: Date,
  db: DbExecutor,
) {
  await db
    .update(paymentEvents)
    .set({ processedAt: now, outcome })
    .where(eq(paymentEvents.id, id));
}

export async function insertRefund(
  values: typeof refunds.$inferInsert,
  db: DbExecutor,
) {
  const [row] = await db.insert(refunds).values(values).returning();
  return row!;
}

// Void (P3-01): the payment the money came in with. The caller holds the
// order lock (orders before payments).
export async function lockPaidPayment(orderId: string, db: DbExecutor) {
  const [row] = await db
    .select(chargeColumns)
    .from(payments)
    .where(and(eq(payments.orderId, orderId), eq(payments.status, "paid")))
    .orderBy(desc(payments.paidAt))
    .limit(1)
    .for("update");
  return row;
}

export async function lockRefund(id: string, db: DbExecutor) {
  const [row] = await db
    .select()
    .from(refunds)
    .where(eq(refunds.id, id))
    .for("update");
  return row;
}

export async function markRefundProcessed(
  id: string,
  values: { approvedBy: string; gatewayRef: string; now: Date },
  db: DbExecutor,
) {
  await db
    .update(refunds)
    .set({
      status: "processed",
      approvedBy: values.approvedBy,
      gatewayRef: values.gatewayRef,
      processedAt: values.now,
    })
    .where(eq(refunds.id, id));
}

export async function markPaymentRefunded(
  id: string,
  now: Date,
  db: DbExecutor,
) {
  await db
    .update(payments)
    .set({ status: "refunded", updatedAt: now })
    .where(eq(payments.id, id));
}

const requester = alias(users, "requester");
const approver = alias(users, "approver");

// O-12 refunds with their order and payment, newest first.
export function selectRefunds(
  where: SQL | undefined,
  limit: number,
  db: DbExecutor = getDb(),
) {
  return db
    .select({
      id: refunds.id,
      orderId: refunds.orderId,
      amount: refunds.amount,
      reason: refunds.reason,
      status: refunds.status,
      gatewayRef: refunds.gatewayRef,
      createdAt: refunds.createdAt,
      processedAt: refunds.processedAt,
      requestedById: refunds.requestedBy,
      requestedByName: requester.name,
      approvedByName: approver.name,
      queueNumber: orders.queueNumber,
      businessDate: orders.businessDate,
      orderStatus: orders.status,
      paymentMethod: payments.method,
      paymentRef: sql<
        string | null
      >`coalesce(${payments.manualReference}, ${payments.providerRef})`,
    })
    .from(refunds)
    .innerJoin(orders, eq(orders.id, refunds.orderId))
    .innerJoin(payments, eq(payments.id, refunds.paymentId))
    .leftJoin(requester, eq(requester.id, refunds.requestedBy))
    .leftJoin(approver, eq(approver.id, refunds.approvedBy))
    .where(where)
    .orderBy(desc(refunds.createdAt), desc(refunds.id))
    .limit(limit);
}

export const refundWhere = {
  requested: () => eq(refunds.status, "requested"),
  processed: () => eq(refunds.status, "processed"),
  ofOrders: (orderIds: string[]) => inArray(refunds.orderId, orderIds),
};

// The caller holds the order lock (orders before payments).
export async function expirePendingPayments(
  orderId: string,
  now: Date,
  db: DbExecutor,
) {
  return db
    .update(payments)
    .set({ status: "expired", updatedAt: now })
    .where(and(eq(payments.orderId, orderId), eq(payments.status, "pending")))
    .returning({
      provider: payments.provider,
      providerRef: payments.providerRef,
    });
}

export async function insertPayments(
  values: (typeof payments.$inferInsert)[],
  db: DbExecutor,
) {
  if (values.length > 0) await db.insert(payments).values(values);
}

export async function deletePaymentsOfOrders(
  orderIds: string[],
  db: DbExecutor,
) {
  if (orderIds.length > 0) {
    await db.delete(payments).where(inArray(payments.orderId, orderIds));
  }
}

// O-02 (P3-03): static-QR payments the staff confirmed by hand, for orders
// with a business date in the range, whatever became of the order since.
export async function countManualConfirmations(
  range: { from: string; to: string },
  db: DbExecutor = getDb(),
) {
  const [row] = await db
    .select({ n: sql<string>`count(*)` })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .where(
      and(
        eq(payments.method, "qris_static_manual"),
        sql`${payments.status} in ('paid', 'refunded')`,
        sql`${orders.businessDate} between ${range.from} and ${range.to}`,
      ),
    );
  return Number(row!.n);
}
