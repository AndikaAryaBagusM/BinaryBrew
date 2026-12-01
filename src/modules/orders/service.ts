import { randomUUID } from "node:crypto";
import { type DbExecutor, getDb } from "@/db/client";
import { AppError } from "@/lib/errors";
import { newPublicToken } from "@/lib/ids";
import { addDays, businessDate } from "@/lib/time";
import { audit } from "@/modules/audit/service";
import { createRateLimiter } from "@/modules/auth/rate-limit";
import {
  consumeElevation,
  COUNTER_ROLES,
  findActiveOwner,
  listActiveCounterStaff,
  requireRole,
  type SessionUser,
} from "@/modules/auth/service";
import {
  getItemCatalog,
  getItemCosts,
  getOrderableItems,
  getRecipes,
  listActiveQrCodes,
  requireOrderingQr,
} from "@/modules/menu/service";
import {
  cancelCharges,
  deleteSeedPayments,
  ensureQrisCharge,
  expirePendingCharges,
  getLatestPayments,
  getOrderPayment,
  getOrderRefunds,
  type PaymentSummary,
  recordSeedPayments,
  type RefundSummary,
  requestVoidRefund,
} from "@/modules/payments/service";
import { recipeCost } from "@/lib/money";
import {
  deductForSale,
  getStockLevels,
  reverseOrderStock,
} from "@/modules/inventory/service";
import { linkSuggestionEvents } from "@/modules/recommendations/service";
import { getSettings } from "@/modules/settings/service";
import { type CsvProblem, readOrderCsv } from "./order-csv";
import { type CartLine, priceOrder } from "./pricing";
import * as repo from "./repo";
import { orderSearch } from "./search";
import { type VoidReason, voidReasonText } from "./void-reasons";
import {
  orderStockNeeds,
  scaleNeeds,
  stockShortfalls,
  unitStockNeeds,
} from "./stock";
import {
  generateSeedOrders,
  ITEM_POPULARITY,
  PLANTED_RULES,
  ruleStats,
  SEED_PARAMETERS,
} from "./seed-generator";

// Order creation (FR-CO-06, FR-CO-08, BR-03, BR-11, Schema §5.1). The server
// prices every order from the database; the client sends ids, options and
// quantities only.

export const MAX_OPEN_ORDERS = 3; // unpaid orders per client (BR-11)

// Tech §9: per IP and per client session, in process memory.
const ordersByIp = createRateLimiter({ limit: 10, windowMs: 60_000 });
const ordersByClient = createRateLimiter({ limit: 5, windowMs: 60_000 });

export function resetOrderRateLimits() {
  ordersByIp.clear();
  ordersByClient.clear();
}

// Every attempt counts, including refused ones.
export function checkOrderRateLimit(
  ip: string,
  clientSession: string,
  now = Date.now(),
) {
  if (
    ordersByIp.isLimited(ip, now) ||
    ordersByClient.isLimited(clientSession, now)
  ) {
    throw new AppError("RATE_LIMITED");
  }
  ordersByIp.hit(ip, now);
  ordersByClient.hit(clientSession, now);
}

export type SelfOrderInput = {
  qrToken: string;
  clientSession: string;
  idempotencyKey: string;
  items: CartLine[];
  recommendationEventIds?: number[];
};

type OrderRow = Awaited<ReturnType<typeof repo.insertOrder>>;
export type CreatedOrder = Omit<OrderRow, "expiresAt"> & { expiresAt: Date };

// Every self-order has an expiry; the column is nullable for later states.
function created(row: OrderRow): CreatedOrder {
  return { ...row, expiresAt: row.expiresAt! };
}

// Creates a self-order awaiting payment with its QRIS charge, or returns the
// order already created with the same idempotency key by this client
// (replayed: true). payment is null only for a replayed order that is no
// longer awaiting payment and never got a charge.
export async function createSelfOrder(
  input: SelfOrderInput,
  { now = new Date() }: { now?: Date } = {},
): Promise<{
  order: CreatedOrder;
  payment: PaymentSummary | null;
  replayed: boolean;
}> {
  // Read before the transaction, so it never waits for a second connection
  // while holding the client lock.
  const { qrTokenId } = await requireOrderingQr(input.qrToken);
  return withCharge(
    await insertOrder(
      { ...input, channel: "self_order", qrTokenId, openOrderCap: true },
      now,
    ),
  );
}

// Walk-in order at the Counter (FR-POS-01, FR-POS-02, Flow §5.3): the same
// prices, options and availability as self-order, also while self-ordering
// is closed (E9), without the open-order cap, paid with the tablet's QRIS.
// clientSession is the tablet browser's own random id.
export type CounterOrderInput = Omit<SelfOrderInput, "qrToken">;

export async function createCounterOrder(
  actor: SessionUser | null,
  input: CounterOrderInput,
  { now = new Date() }: { now?: Date } = {},
): Promise<{
  order: CreatedOrder;
  payment: PaymentSummary | null;
  replayed: boolean;
}> {
  const user = requireRole(actor, COUNTER_ROLES);
  return withCharge(
    await insertOrder(
      { ...input, channel: "counter", createdBy: user.userId },
      now,
    ),
  );
}

// After commit, so the gateway call never runs while locks are held. A retry
// with the same key creates the charge if this step failed.
async function withCharge({
  order,
  replayed,
}: {
  order: CreatedOrder;
  replayed: boolean;
}) {
  const payment = await ensureQrisCharge({
    orderId: order.id,
    orderStatus: order.status,
    amount: order.total,
    expiresAt: order.expiresAt,
  });
  return { order, payment, replayed };
}

type NewOrder = {
  clientSession: string;
  idempotencyKey: string;
  items: CartLine[];
  recommendationEventIds?: number[];
} & (
  | { channel: "self_order"; qrTokenId: string; openOrderCap: true }
  | { channel: "counter"; createdBy: string }
);

async function insertOrder(
  input: NewOrder,
  now: Date,
): Promise<{ order: CreatedOrder; replayed: boolean }> {
  const settings = await getSettings([
    "tax_rate_bps",
    "tax_inclusive",
    "service_charge_bps",
    "order_expiry_minutes",
    "business_day_cutoff",
  ]);

  return getDb().transaction(async (tx) => {
    await repo.lockClientSession(input.clientSession, tx);

    const existing = await repo.selectByIdempotencyKey(
      input.clientSession,
      input.idempotencyKey,
      tx,
    );
    if (existing) return { order: created(existing), replayed: true };

    if (input.channel === "self_order") {
      const open = await repo.countOpenOrders(input.clientSession, now, tx);
      if (open >= MAX_OPEN_ORDERS) {
        throw new AppError("OPEN_ORDER_LIMIT", {
          details: { limit: MAX_OPEN_ORDERS },
        });
      }
    }

    const items = await getOrderableItems(
      input.items.map((line) => line.menuItemId),
      tx,
    );
    // Named in request order, once each, so the cart can be corrected
    // before paying (FR-CO-06).
    const unavailable = [...new Set(input.items.map((l) => l.menuItemId))]
      .map((id) => items.find((item) => item.id === id))
      .filter((item) => item !== undefined && !item.isAvailable)
      .map((item) => ({ menuItemId: item!.id, name: item!.name }));
    if (unavailable.length > 0) {
      throw new AppError("ITEM_SOLD_OUT", { details: { items: unavailable } });
    }

    const priced = priceOrder(input.items, items, {
      taxRateBps: settings.tax_rate_bps,
      taxInclusive: settings.tax_inclusive,
      serviceChargeBps: settings.service_charge_bps,
    });
    // A QRIS charge must be more than zero (payments_amount_check).
    if (priced.total <= 0) {
      throw new AppError("VALIDATION_FAILED", {
        details: { reason: "zero_total" },
      });
    }
    // The whole order against current stock (FR-IV-04, Schema §5.1 step 4):
    // recipe plus chosen option deltas, times quantity. Unpaid orders hold no
    // stock; it is deducted at payment (BR-05).
    const stock = await getStockLevels(
      [...orderStockNeeds(input.items, items).keys()],
      tx,
    );
    const short = stockShortfalls(
      input.items,
      items,
      new Map([...stock].map(([id, level]) => [id, level.stockMilli])),
    );
    if (short.length > 0) {
      throw new AppError("NOT_ENOUGH_STOCK", { details: { items: short } });
    }

    const order = await repo.insertOrder(
      {
        publicToken: newPublicToken(),
        businessDate: businessDate(now, settings.business_day_cutoff),
        channel: input.channel,
        qrTokenId: input.channel === "self_order" ? input.qrTokenId : null,
        createdBy: input.channel === "counter" ? input.createdBy : null,
        clientSession: input.clientSession,
        idempotencyKey: input.idempotencyKey,
        subtotal: priced.subtotal,
        serviceChargeBps: priced.serviceChargeBps,
        serviceCharge: priced.serviceCharge,
        taxRateBps: priced.taxRateBps,
        taxAmount: priced.taxAmount,
        taxInclusive: priced.taxInclusive,
        total: priced.total,
        expiresAt: new Date(
          now.getTime() + settings.order_expiry_minutes * 60_000,
        ),
      },
      tx,
    );

    // Ids are made here so each line's options can point at it.
    const lines = priced.lines.map((line) => ({ ...line, id: randomUUID() }));
    await repo.insertOrderItems(
      lines.map((line, position) => ({
        id: line.id,
        position,
        orderId: order.id,
        menuItemId: line.menuItemId,
        nameSnapshot: line.name,
        unitPrice: line.unitPrice,
        modifiersTotal: line.modifiersTotal,
        quantity: line.quantity,
        lineTotal: line.lineTotal,
      })),
      tx,
    );
    // Each option's ingredient deltas per unit, as they are now (Schema
    // §3.6): the stock deduction at payment (P2-04) reads this snapshot.
    const deltas = new Map(
      items.flatMap((item) =>
        item.modifierGroups.flatMap((group) =>
          group.options.map((option) => [option.id, option.ingredientDeltas]),
        ),
      ),
    );
    await repo.insertOrderItemModifiers(
      lines.flatMap((line) =>
        line.modifiers.map((modifier, position) => ({
          orderItemId: line.id,
          position,
          modifierOptionId: modifier.optionId,
          groupNameSnapshot: modifier.groupName,
          optionNameSnapshot: modifier.optionName,
          priceDeltaSnapshot: modifier.priceDelta,
          ingredientDeltas: deltas.get(modifier.optionId) ?? [],
        })),
      ),
      tx,
    );
    // FR-RC-04: the suggestions shown, accepted or rejected for this cart.
    await linkSuggestionEvents(
      order.id,
      input.clientSession,
      input.recommendationEventIds ?? [],
      tx,
    );

    return { order: created(order), replayed: false };
  });
}

// Payment side of Schema §5.2. The payments module calls these inside its
// transaction; orders are locked before payments.

export type LockedOrder = NonNullable<
  Awaited<ReturnType<typeof repo.lockOrder>>
>;

export function lockOrderForPayment(
  orderId: string,
  db: DbExecutor,
): Promise<LockedOrder | undefined> {
  return repo.lockOrder(orderId, db);
}

// Late payment (FR-PM-07): every ordered item must still be orderable.
export async function orderItemsStillAvailable(
  orderId: string,
  db: DbExecutor,
): Promise<boolean> {
  const ids = [...new Set(await repo.selectOrderMenuItemIds(orderId, db))];
  const items = await getOrderableItems(ids, db);
  return items.length === ids.length && items.every((i) => i.isAvailable);
}

// Marks the order paid with the next queue number of its business day, and
// takes its ingredients out of stock in the same transaction (Schema §5.2
// steps 5-6). Every paid path comes here: webhook, late-payment revival and
// manual confirmation. order.paid is emitted when the transaction commits.
export async function markOrderPaid(
  order: LockedOrder,
  now: Date,
  db: DbExecutor,
): Promise<number> {
  const queueNumber = await repo.markOrderPaid(
    order.id,
    order.businessDate,
    now,
    db,
  );
  await deductOrderStock(order.id, now, db);
  await repo.notifyOrderEvents(
    { orderId: order.id, status: "paid", queueNumber },
    db,
  );
  return queueNumber;
}

// FR-IV-03, FR-HP-03, BR-05. Each line needs the item's current recipe plus
// the option deltas snapshotted with the order, never below zero per
// ingredient (orders/stock.ts, the checkout rule), times its quantity. The
// whole order is deducted at once (one movement per ingredient); stock may go
// negative. unit_cogs is the per-unit need at the current average costs,
// rounded once; null for an item without a recipe (HPP unknown, not zero).
async function deductOrderStock(orderId: string, now: Date, db: DbExecutor) {
  const lines = await repo.selectOrderLinesForStock(orderId, db);
  const recipes = await getRecipes(
    lines.map((line) => line.menuItemId),
    db,
  );
  const perLine = lines.map((line) => ({
    line,
    unit: unitStockNeeds(recipes.get(line.menuItemId) ?? [], line.deltas),
  }));
  const needs = new Map<string, number>();
  for (const { line, unit } of perLine) {
    for (const [id, milli] of scaleNeeds(unit, line.quantity)) {
      needs.set(id, (needs.get(id) ?? 0) + milli);
    }
  }
  const costs =
    needs.size > 0
      ? await deductForSale({ orderId, needs, now }, db)
      : new Map<string, string>();
  await repo.setUnitCogs(
    perLine.map(({ line, unit }) => ({
      id: line.id,
      unitCogs: recipes.has(line.menuItemId)
        ? recipeCost(
            [...unit].map(([id, quantityMilli]) => ({
              quantityMilli,
              avgCost: costs.get(id) ?? "0",
            })),
          )
        : null,
    })),
    db,
  );
}

// Customer status link (C-05, C-06, C-07). The public token is the only key;
// the internal id never leaves the server.

const PUBLIC_TOKEN = /^[A-Za-z0-9_-]{22}$/;

export type OrderStatus = LockedOrder["status"];

export type PublicOrder = {
  publicToken: string;
  status: OrderStatus;
  queueNumber: number | null;
  createdAt: Date;
  paidAt: Date | null;
  expiresAt: Date | null;
  subtotal: number;
  serviceCharge: number;
  taxAmount: number;
  taxInclusive: boolean;
  total: number;
  items: {
    name: string;
    quantity: number;
    lineTotal: number;
    options: string[];
  }[];
  payment: {
    id: string;
    method: "qris_dynamic" | "qris_static_manual" | "cash";
    amount: number;
    qrString: string | null; // only while it can still be paid
    expiresAt: Date | null;
  } | null;
  menuPath: string | null; // null once the table's QR code is rotated
};

async function findByPublicToken(publicToken: string) {
  if (!PUBLIC_TOKEN.test(publicToken)) throw new AppError("NOT_FOUND");
  const row = await repo.selectByPublicToken(publicToken);
  if (!row) throw new AppError("NOT_FOUND");
  return row;
}

export async function getPublicOrder(
  publicToken: string,
): Promise<PublicOrder> {
  const { id, qrToken, ...order } = await findByPublicToken(publicToken);
  const [items, payment] = await Promise.all([
    repo.selectOrderLines(id),
    getOrderPayment(id),
  ]);
  const payable =
    order.status === "awaiting_payment" && payment?.status === "pending";
  return {
    ...order,
    items,
    payment: payment
      ? {
          id: payment.id,
          method: payment.method,
          amount: payment.amount,
          qrString: payable ? payment.qrString : null,
          expiresAt: payment.expiresAt,
        }
      : null,
    menuPath: qrToken ? `/o/${qrToken}` : null,
  };
}

// For the SSE stream: which order_events belong to this link, and its state
// right now.
export async function getOrderLiveState(publicToken: string) {
  const { id, status, queueNumber } = await findByPublicToken(publicToken);
  return { orderId: id, status, queueNumber };
}

// T-01 queue board (FR-QF-04, D19): numbers only, never anything that could
// identify a customer. Same scope as the Counter queue: every unfinished
// order, whatever its business day, until staff move it on.
export type Board = { preparing: number[]; ready: number[] };

export async function getBoard(): Promise<Board> {
  const { preparing, ready } = await repo.selectBoardNumbers();
  // Paid orders always have a number (orders checks).
  const numbers = (rows: { queueNumber: number | null }[]) =>
    rows.map((row) => row.queueNumber!);
  return { preparing: numbers(preparing), ready: numbers(ready) };
}

// C-05 "Kembali ke keranjang": an unpaid self-order expires now, so it stops
// counting toward the open-order cap. Anything else is left as it is (BR-06)
// and its status returned, so repeating the call is safe.
export async function cancelSelfOrder(
  publicToken: string,
  { now = new Date() }: { now?: Date } = {},
): Promise<{ status: OrderStatus }> {
  if (!PUBLIC_TOKEN.test(publicToken)) throw new AppError("NOT_FOUND");
  const { status, providerRefs } = await getDb().transaction(async (tx) => {
    const order = await repo.lockByPublicToken(publicToken, tx);
    if (!order) throw new AppError("NOT_FOUND");
    if (order.status !== "awaiting_payment" || order.channel !== "self_order") {
      return { status: order.status, providerRefs: [] };
    }
    const providerRefs = await expireOrder(order.id, now, tx);
    return { status: "expired" as const, providerRefs };
  });
  await cancelCharges(providerRefs);
  return { status };
}

// S-04 "Batalkan": an unpaid counter order expires now, with its charge. Like
// cancelSelfOrder, anything else is left as it is and its status returned:
// the customer may have paid a moment earlier.
export async function cancelCounterOrder(
  actor: SessionUser | null,
  orderId: string,
  { now = new Date() }: { now?: Date } = {},
): Promise<{ status: OrderStatus }> {
  requireRole(actor, COUNTER_ROLES);
  if (!UUID.test(orderId)) throw new AppError("NOT_FOUND");
  const { status, providerRefs } = await getDb().transaction(async (tx) => {
    const order = await repo.lockOrder(orderId, tx);
    if (!order) throw new AppError("NOT_FOUND");
    if (order.status !== "awaiting_payment" || order.channel !== "counter") {
      return { status: order.status, providerRefs: [] };
    }
    const providerRefs = await expireOrder(order.id, now, tx);
    return { status: "expired" as const, providerRefs };
  });
  await cancelCharges(providerRefs);
  return { status };
}

// S-04 and S-06 (FR-POS-05): one order with its lines, totals, payment and
// times, for any channel.
export type CounterOrderDetail = {
  id: string;
  publicToken: string;
  queueNumber: number | null;
  status: OrderStatus;
  channel: "self_order" | "counter";
  table: string | null;
  createdByName: string | null;
  subtotal: number;
  serviceCharge: number;
  taxAmount: number;
  taxInclusive: boolean;
  total: number;
  createdAt: Date;
  expiresAt: Date | null;
  paidAt: Date | null;
  preparingAt: Date | null;
  readyAt: Date | null;
  completedAt: Date | null;
  voidedAt: Date | null;
  voidReason: string | null;
  voidedByName: string | null;
  items: {
    name: string;
    quantity: number;
    lineTotal: number;
    options: string[];
  }[];
  payment: {
    id: string;
    method: "qris_dynamic" | "qris_static_manual" | "cash";
    status: "pending" | "paid" | "failed" | "expired" | "refunded";
    amount: number;
    qrString: string | null; // only while the charge is pending
    expiresAt: Date | null;
    paidAt: Date | null;
    reference: string | null; // manual reference, else the gateway's
  } | null;
};

export async function getCounterOrder(
  actor: SessionUser | null,
  orderId: string,
): Promise<CounterOrderDetail> {
  requireRole(actor, COUNTER_ROLES);
  return orderDetail(orderId);
}

async function orderDetail(orderId: string): Promise<CounterOrderDetail> {
  if (!UUID.test(orderId)) throw new AppError("NOT_FOUND");
  const order = await repo.selectCounterOrder(orderId);
  if (!order) throw new AppError("NOT_FOUND");
  const [lines, payment] = await Promise.all([
    repo.selectOrderLines(order.id),
    getOrderPayment(order.id),
  ]);
  return {
    ...order,
    items: lines,
    payment: payment
      ? {
          id: payment.id,
          method: payment.method,
          status: payment.status,
          amount: payment.amount,
          qrString: payment.status === "pending" ? payment.qrString : null,
          expiresAt: payment.expiresAt,
          paidAt: payment.paidAt,
          reference: payment.manualReference ?? payment.providerRef,
        }
      : null,
  };
}

// --- Void and refunds (P3-01, FR-PM-08, FR-IV-09, BR-07, BR-08) ---

// The owner, or staff with the owner's PIN (FR-PM-08); not the barista.
export const VOID_ROLES = ["owner", "staff"] as const;

export { voidReasons, type VoidReason } from "./void-reasons";

const VOIDABLE: readonly OrderStatus[] = ["paid", "preparing", "ready"];

// S-06 "Batalkan pesanan" (Schema §5.4, Flow §9). One transaction, order
// locked first: spend the owner's elevation (scope void_order), mark the
// order voided, give the ingredients back (as waste too once preparation had
// started: BR-08), ask for the paid amount back and audit both steps. The
// counter, the customer's status page and the board hear it on commit.
export async function voidOrder(
  actor: SessionUser | null,
  input: {
    orderId: string;
    reason: VoidReason;
    note?: string;
    elevationId: string;
  },
  { now = new Date() }: { now?: Date } = {},
): Promise<{
  status: "voided";
  stock: "returned" | "wasted" | "none";
  refund: { id: string; amount: number } | null;
}> {
  const user = requireRole(actor, VOID_ROLES);
  if (!UUID.test(input.orderId)) throw new AppError("NOT_FOUND");
  const reason = voidReasonText(input.reason, input.note);
  if (!reason) throw new AppError("VALIDATION_FAILED");

  return getDb().transaction(async (tx) => {
    const order = await repo.lockOrder(input.orderId, tx);
    if (!order) throw new AppError("NOT_FOUND");
    if (!VOIDABLE.includes(order.status)) {
      throw new AppError("ORDER_STATUS_CHANGED", {
        details: { status: order.status },
      });
    }
    const elevation = await consumeElevation(
      user,
      { elevationId: input.elevationId, scope: "void_order" },
      { now, db: tx },
    );
    await repo.markOrderVoided(
      order.id,
      { userId: user.userId, reason, now },
      tx,
    );
    const prepared = order.status !== "paid";
    const moved = await reverseOrderStock(
      { orderId: order.id, prepared, userId: user.userId, now },
      tx,
    );
    const stock =
      moved.ingredients === 0 ? "none" : prepared ? "wasted" : "returned";
    const refund = await requestVoidRefund(
      { orderId: order.id, userId: user.userId, reason },
      tx,
    );
    await audit(
      {
        action: "order.void",
        actor: user,
        entity: { type: "order", id: order.id },
        reason,
        metadata: {
          queueNumber: order.queueNumber,
          fromStatus: order.status,
          stock,
          refundId: refund?.id ?? null,
          amount: refund?.amount ?? 0,
          elevationId: elevation.elevationId,
          ownerUserId: elevation.ownerUserId,
        },
      },
      { db: tx, now },
    );
    if (refund) {
      await audit(
        {
          action: "refund.request",
          actor: user,
          entity: { type: "refund", id: refund.id },
          reason,
          metadata: {
            orderId: order.id,
            paymentId: refund.paymentId,
            amount: refund.amount,
          },
        },
        { db: tx, now },
      );
    }
    await repo.notifyOrderEvents(
      { orderId: order.id, status: "voided", queueNumber: order.queueNumber },
      tx,
    );
    return {
      status: "voided" as const,
      stock,
      refund: refund && { id: refund.id, amount: refund.amount },
    };
  });
}

// O-12 Orders (FR-OW-08): every order of one business day (today when none
// is given), newest first, with its payment and refund state. `q` keeps the
// orders whose queue number is the number in it ("12", "#012") or whose
// payment reference contains it.
export type OwnerOrderRow = {
  id: string;
  queueNumber: number | null;
  status: OrderStatus;
  channel: "self_order" | "counter";
  table: string | null;
  createdByName: string | null;
  total: number;
  createdAt: Date;
  paidAt: Date | null;
  payment: {
    method: "qris_dynamic" | "qris_static_manual" | "cash";
    status: "pending" | "paid" | "failed" | "expired" | "refunded";
    reference: string | null;
  } | null;
  refund: "requested" | "processed" | null;
};

export async function listOwnerOrders(
  actor: SessionUser | null,
  input: { date?: string; q?: string },
  { now = new Date() }: { now?: Date } = {},
): Promise<{ date: string; today: string; orders: OwnerOrderRow[] }> {
  requireRole(actor, ["owner"]);
  const { business_day_cutoff: cutoff } = await getSettings([
    "business_day_cutoff",
  ]);
  const today = businessDate(now, cutoff);
  const date = input.date ?? today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today) {
    throw new AppError("VALIDATION_FAILED");
  }
  const rows = await repo.selectOrdersOfDay(date);
  const ids = rows.map((row) => row.id);
  const [payments, refunds] = await Promise.all([
    getLatestPayments(ids),
    getOrderRefunds(ids),
  ]);
  const refundOf = new Map<string, RefundSummary["status"]>();
  for (const refund of refunds) {
    // An open request wins over a processed one.
    if (refundOf.get(refund.orderId) !== "requested") {
      refundOf.set(refund.orderId, refund.status);
    }
  }
  const list = rows.map((row) => {
    const payment = payments.get(row.id);
    return {
      ...row,
      payment: payment
        ? {
            method: payment.method,
            status: payment.status,
            reference: payment.manualReference ?? payment.providerRef,
          }
        : null,
      refund: refundOf.get(row.id) ?? null,
    };
  });
  const matches = orderSearch(input.q);
  return {
    date,
    today,
    orders: list.filter((row) =>
      matches(row.queueNumber, [row.payment?.reference ?? null]),
    ),
  };
}

// O-12 detail: S-06's view of the order plus its refunds.
export async function getOwnerOrder(
  actor: SessionUser | null,
  orderId: string,
): Promise<CounterOrderDetail & { refunds: RefundSummary[] }> {
  requireRole(actor, ["owner"]);
  const order = await orderDetail(orderId);
  return { ...order, refunds: await getOrderRefunds([order.id]) };
}

// Schema §5.3 expiry, shared with the sweep (P1-09). The caller holds the
// order lock; order_events hears it on commit. Returns the charges to cancel
// at the provider after commit (cancelCharges).
export async function expireOrder(
  orderId: string,
  now: Date,
  db: DbExecutor,
): Promise<string[]> {
  await repo.markOrderExpired(orderId, now, db);
  const providerRefs = await expirePendingCharges(orderId, now, db);
  await repo.notifyOrderEvents(
    { orderId, status: "expired", queueNumber: null },
    db,
  );
  return providerRefs;
}

// Sweep (Schema §5.3, FR-PM-04). Each order is its own transaction; one held
// by a payment in progress is skipped and seen again on the next run, and a
// payment that arrives after expiry follows the late-payment rule. Returns
// the expired order ids.
export async function expireOverdueOrders({
  now = new Date(),
}: { now?: Date } = {}): Promise<string[]> {
  const expired: string[] = [];
  for (const id of await repo.selectOverdueOrderIds(now, getDb())) {
    const providerRefs = await getDb().transaction(async (tx) => {
      if (!(await repo.lockOverdueOrder(id, now, tx))) return null;
      return expireOrder(id, now, tx);
    });
    if (!providerRefs) continue;
    expired.push(id);
    await cancelCharges(providerRefs);
  }
  return expired;
}

// Sweep (Schema §5.3, FR-QF-05): Ready orders nobody marked collected.
// Returns the completed order ids.
export async function completeStaleReadyOrders({
  now = new Date(),
}: { now?: Date } = {}): Promise<string[]> {
  const { ready_auto_complete_minutes: minutes } = await getSettings([
    "ready_auto_complete_minutes",
  ]);
  const readyBefore = new Date(now.getTime() - minutes * 60_000);
  return getDb().transaction(async (tx) => {
    const completed = await repo.markReadyOrdersCompleted(readyBefore, now, tx);
    for (const { id, queueNumber } of completed) {
      await repo.notifyOrderEvents(
        { orderId: id, status: "completed", queueNumber },
        tx,
      );
    }
    return completed.map((row) => row.id);
  });
}

// Counter queue (FR-QF-02, S-02).

export type QueueStatus = "paid" | "preparing" | "ready";

export type CounterOrder = {
  id: string;
  queueNumber: number;
  status: QueueStatus;
  channel: "self_order" | "counter";
  paidAt: Date;
  preparingAt: Date | null;
  readyAt: Date | null;
  items: { name: string; quantity: number; options: string[] }[];
};

export async function listCounterQueue(
  actor: SessionUser | null,
): Promise<CounterOrder[]> {
  requireRole(actor, COUNTER_ROLES);
  const rows = await repo.selectCounterQueue();
  const lines = await repo.selectLinesOfOrders(rows.map((row) => row.id));
  // Paid orders always have a number and a payment time (orders checks).
  return rows.map((row) => ({
    ...row,
    queueNumber: row.queueNumber!,
    status: row.status as QueueStatus,
    paidAt: row.paidAt!,
    items: (lines.get(row.id) ?? []).map(({ name, quantity, options }) => ({
      name,
      quantity,
      options,
    })),
  }));
}

// GET /api/counter/orders (P3-07): the queue and whether QR self-ordering
// is on, so S-02 and S-10 can tell staff why no QR orders arrive (E9).
export type CounterQueue = {
  orders: CounterOrder[];
  orderingEnabled: boolean;
};
export async function getCounterQueue(
  actor: SessionUser | null,
): Promise<CounterQueue> {
  const orders = await listCounterQueue(actor);
  const { ordering_enabled } = await getSettings(["ordering_enabled"]);
  return { orders, orderingEnabled: ordering_enabled };
}

const NEXT_STATUS: Partial<Record<OrderStatus, CounterStatus>> = {
  paid: "preparing",
  preparing: "ready",
  ready: "completed",
};
export type CounterStatus = "preparing" | "ready" | "completed";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Start → Ready → Collected, one step at a time (Schema §5.3, BR-01). The
// row lock makes a second tap on the same order wait and then see the new
// status: it gets ORDER_STATUS_CHANGED with that status (Flow E18).
export async function advanceOrderStatus(
  actor: SessionUser | null,
  input: { orderId: string; status: CounterStatus },
  { now = new Date() }: { now?: Date } = {},
): Promise<{ status: CounterStatus; queueNumber: number | null }> {
  requireRole(actor, COUNTER_ROLES);
  if (!UUID.test(input.orderId)) throw new AppError("NOT_FOUND");
  return getDb().transaction(async (tx) => {
    const order = await repo.lockOrder(input.orderId, tx);
    if (!order) throw new AppError("NOT_FOUND");
    if (NEXT_STATUS[order.status] !== input.status) {
      throw new AppError("ORDER_STATUS_CHANGED", {
        details: { status: order.status },
      });
    }
    const queueNumber = await repo.setOrderStatus(
      order.id,
      input.status,
      now,
      tx,
    );
    await repo.notifyOrderEvents(
      { orderId: order.id, status: input.status, queueNumber },
      tx,
    );
    return { status: input.status, queueNumber };
  });
}

// HPP report (P2-06, FR-HP-04; reports module): what each item sold between
// two business dates (inclusive) in paid orders that were not voided.
// Revenue is the line totals; HPP is unit_cogs × quantity over the lines that
// have it, and uncostedQuantity counts the portions without one.
export type ItemSales = {
  menuItemId: string;
  quantity: number;
  revenue: number;
  cogs: number;
  uncostedQuantity: number;
};

export function getSalesByItem(
  range: { from: string; to: string },
  db: DbExecutor = getDb(),
): Promise<ItemSales[]> {
  return repo.selectSalesByItem(range, db);
}

// The business date of the oldest paid order, or null when there is none.
export async function getFirstSaleDate(
  db: DbExecutor = getDb(),
): Promise<string | null> {
  return repo.selectFirstSaleDate(db);
}

// Order history (FR-RC-07, docs/06 §7): demo orders from the seed generator
// and orders imported from the old POS. Both are completed, paid orders
// flagged is_seed; their client_session tells them apart and makes a rerun
// safe. Command line only (scripts/), so there is no actor.

export const SEED_SESSION = "seed";
export const IMPORT_SESSION = "import";

// A seeded customer pays this long after ordering.
const SEED_PAYMENT_DELAY_MS = 2 * 60_000;

type PastOrder = Omit<
  Parameters<typeof repo.insertOrderBatch>[0][number],
  "id" | "queueNumber" | "paidAt" | "businessDate" | "createdAt"
> & {
  paidAt: Date;
  createdAt: Date;
  businessDate: string;
  lines: {
    menuItemId: string;
    name: string;
    unitPrice: number;
    quantity: number;
  }[];
};

// Queue numbers continue the counter of each business day in payment order
// (BR-04); days are taken oldest first, so counter rows lock in a fixed order.
// History has no options, so each line's unit_cogs is the item's HPP from its
// current recipe and average costs (P2-06), null without a recipe. Stock is
// not deducted: these sales happened before stock was tracked.
async function insertPastOrders(list: PastOrder[], db: DbExecutor) {
  const costs = await getItemCosts(
    [...new Set(list.flatMap((order) => order.lines.map((l) => l.menuItemId)))],
    db,
  );
  const days = new Map<string, PastOrder[]>();
  const byPayment = [...list].sort(
    (a, b) => a.paidAt.getTime() - b.paidAt.getTime(),
  );
  for (const order of byPayment) {
    const day = days.get(order.businessDate);
    if (day) day.push(order);
    else days.set(order.businessDate, [order]);
  }
  const orderRows = [];
  const itemRows = [];
  for (const date of [...days.keys()].sort()) {
    const day = days.get(date)!;
    const first = await repo.reserveQueueNumbers(date, day.length, db);
    for (const [index, { lines, ...order }] of day.entries()) {
      const id = randomUUID();
      orderRows.push({ ...order, id, queueNumber: first + index });
      itemRows.push(
        ...lines.map((line, position) => ({
          orderId: id,
          position,
          menuItemId: line.menuItemId,
          nameSnapshot: line.name,
          unitPrice: line.unitPrice,
          quantity: line.quantity,
          lineTotal: line.unitPrice * line.quantity,
          unitCogs: costs.get(line.menuItemId)?.hpp ?? null,
        })),
      );
    }
  }
  await repo.insertOrderBatch(orderRows, itemRows, db);
  return orderRows;
}

export type PlantedRuleResult = {
  antecedent: string;
  consequent: string;
  targetConfidence: number;
  support: number;
  confidence: number;
  lift: number;
};

export type SeedResult =
  | { status: "exists"; existing: number }
  | {
      status: "created";
      created: number;
      replaced: number;
      firstDate: string;
      lastDate: string;
      rules: PlantedRuleResult[];
    };

// `npm run seed:orders`: about 2,000 orders over the 60 business days ending
// on endDate, priced with the current menu prices, tax and service charge.
// Refuses to add a second set; `replace` deletes the earlier one first.
// endDate must be before the current business day, so no live order shares a
// seeded day.
export async function seedDemoOrders(
  { endDate, replace = false }: { endDate: string; replace?: boolean },
  { now = new Date(), db = getDb() }: { now?: Date; db?: DbExecutor } = {},
): Promise<SeedResult> {
  return db.transaction(async (tx) => {
    await repo.lockClientSession(SEED_SESSION, tx);
    const settings = await getSettings(
      [
        "tax_rate_bps",
        "tax_inclusive",
        "service_charge_bps",
        "order_expiry_minutes",
        "business_day_cutoff",
      ],
      tx,
    );
    if (endDate >= businessDate(now, settings.business_day_cutoff)) {
      throw new AppError("VALIDATION_FAILED", {
        details: { reason: "end_date_not_past", endDate },
      });
    }

    const existing = await repo.selectSessionOrders(SEED_SESSION, tx);
    if (existing.length > 0 && !replace) {
      return { status: "exists", existing: existing.length };
    }
    const ids = existing.map((order) => order.id);
    await deleteSeedPayments(ids, tx);
    await repo.deleteOrders(ids, tx);
    await repo.rewindQueueCounters(
      [...new Set(existing.map((order) => order.businessDate))],
      tx,
    );

    const catalog = await getItemCatalog(tx);
    const found = ITEM_POPULARITY.map(([name]) => ({
      name,
      item: catalog.find((entry) => entry.name === name),
    }));
    const missing = found.filter((e) => !e.item).map((e) => e.name);
    const tables = (await listActiveQrCodes(tx)).filter((qr) =>
      qr.label.startsWith("Meja "),
    );
    const staff = await listActiveCounterStaff(tx);
    if (missing.length > 0 || tables.length === 0 || staff.length === 0) {
      // The demo menu, tables and staff come from `npm run db:seed`.
      throw new AppError("VALIDATION_FAILED", {
        details: {
          reason: "demo_data_missing",
          menuItems: missing,
          tables: tables.length,
          staff: staff.length,
        },
      });
    }
    const pricingItems = found.map(({ item }) => ({
      id: item!.id,
      name: item!.name,
      price: item!.price,
      modifierGroups: [],
    }));
    const idByName = new Map(pricingItems.map((item) => [item.name, item.id]));
    const rates = {
      taxRateBps: settings.tax_rate_bps,
      taxInclusive: settings.tax_inclusive,
      serviceChargeBps: settings.service_charge_bps,
    };

    const generated = generateSeedOrders({ endDate });
    const inserted = await insertPastOrders(
      generated.map((order, n) => {
        const priced = priceOrder(
          order.lines.map((line) => ({
            menuItemId: idByName.get(line.name)!,
            quantity: line.quantity,
            modifierOptionIds: [],
          })),
          pricingItems,
          rates,
        );
        const createdAt = new Date(
          order.paidAt.getTime() - SEED_PAYMENT_DELAY_MS,
        );
        const selfOrder = order.channel === "self_order";
        return {
          publicToken: newPublicToken(),
          businessDate: businessDate(
            order.paidAt,
            settings.business_day_cutoff,
          ),
          channel: order.channel,
          status: "completed" as const,
          qrTokenId: selfOrder ? tables[order.table % tables.length]!.id : null,
          createdBy: selfOrder ? null : staff[order.staff % staff.length]!.id,
          clientSession: SEED_SESSION,
          idempotencyKey: `seed:${n + 1}`,
          subtotal: priced.subtotal,
          serviceChargeBps: priced.serviceChargeBps,
          serviceCharge: priced.serviceCharge,
          taxRateBps: priced.taxRateBps,
          taxAmount: priced.taxAmount,
          taxInclusive: priced.taxInclusive,
          total: priced.total,
          expiresAt: new Date(
            createdAt.getTime() + settings.order_expiry_minutes * 60_000,
          ),
          paidAt: order.paidAt,
          preparingAt: order.preparingAt,
          readyAt: order.readyAt,
          completedAt: order.completedAt,
          isSeed: true,
          createdAt,
          updatedAt: order.completedAt,
          lines: priced.lines,
        };
      }),
      tx,
    );
    await recordSeedPayments(
      inserted.map((order) => ({
        orderId: order.id,
        amount: order.total,
        createdAt: order.createdAt,
        paidAt: order.paidAt,
      })),
      tx,
    );

    return {
      status: "created",
      created: inserted.length,
      replaced: existing.length,
      firstDate: addDays(endDate, 1 - SEED_PARAMETERS.days),
      lastDate: endDate,
      rules: PLANTED_RULES.map((rule) => ({
        antecedent: rule.antecedent,
        consequent: rule.consequent,
        targetConfidence: rule.targetConfidence,
        ...ruleStats(generated, rule.antecedent, rule.consequent),
      })),
    };
  });
}

export type ImportResult =
  | { status: "invalid"; problems: CsvProblem[] }
  | {
      status: "checked" | "imported";
      orders: number;
      lines: number;
      skipped: number; // order_refs imported before
    };

// `npm run import:orders`: order history from the old POS (CSV format in
// docs/02 §10). All or nothing: any bad row and nothing is imported. An
// order_ref imported before is skipped, so a file can be imported again after
// rows are added. The old POS tax and payment method are unknown: the total
// is the sum of the lines, and there is no payment row.
export async function importOrderHistory(
  csv: string,
  {
    dryRun = false,
    now = new Date(),
    db = getDb(),
  }: { dryRun?: boolean; now?: Date; db?: DbExecutor } = {},
): Promise<ImportResult> {
  return db.transaction(async (tx) => {
    await repo.lockClientSession(IMPORT_SESSION, tx);
    const { orders, problems } = readOrderCsv(
      csv,
      await getItemCatalog(tx),
      now,
    );
    if (problems.length > 0) return { status: "invalid", problems };

    const known = new Set(
      (await repo.selectSessionOrders(IMPORT_SESSION, tx)).map(
        (order) => order.idempotencyKey,
      ),
    );
    const fresh = orders.filter((order) => !known.has(order.ref));
    const summary = {
      orders: fresh.length,
      lines: fresh.reduce((sum, order) => sum + order.lines.length, 0),
      skipped: orders.length - fresh.length,
    };
    // Imported orders count as taken at the Counter by the owner.
    const owner = await findActiveOwner(tx);
    if (!owner) {
      throw new AppError("VALIDATION_FAILED", {
        details: { reason: "owner_missing" },
      });
    }
    if (dryRun) return { status: "checked", ...summary };

    const { business_day_cutoff } = await getSettings(
      ["business_day_cutoff"],
      tx,
    );
    await insertPastOrders(
      fresh.map((order) => {
        const subtotal = order.lines.reduce(
          (sum, line) => sum + line.unitPrice * line.quantity,
          0,
        );
        return {
          publicToken: newPublicToken(),
          businessDate: businessDate(order.paidAt, business_day_cutoff),
          channel: "counter" as const,
          status: "completed" as const,
          createdBy: owner.id,
          clientSession: IMPORT_SESSION,
          idempotencyKey: order.ref,
          subtotal,
          total: subtotal,
          paidAt: order.paidAt,
          completedAt: order.paidAt,
          isSeed: true,
          createdAt: order.paidAt,
          updatedAt: order.paidAt,
          lines: order.lines,
        };
      }),
      tx,
    );
    return { status: "imported", ...summary };
  });
}

// --- Owner dashboard (P3-03, FR-OW-06; reports module) ---

// Paid, not voided orders with a business date in the range: how many, what
// they paid, how many came through the QR self-order, whether any are
// seeded or imported history, orders per hour paid and the best sellers.
// Plain reads, never cached.
export async function getSalesOverview(range: { from: string; to: string }) {
  const [summary, perHour, bestSellers] = await Promise.all([
    repo.selectPeriodSummary(range),
    repo.selectOrdersPerHour(range),
    repo.selectBestSellers(range, 1),
  ]);
  return { ...summary, perHour, bestSeller: bestSellers[0] ?? null };
}
