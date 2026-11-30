import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  type SQL,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { type DbExecutor, getDb } from "@/db/client";
import { auditLogs, devices, users } from "@/db/schema";

// SQL only. audit_logs is append-only: there is no update or delete here, and
// a database trigger refuses them (Schema §3.8, BR-10).
export async function insertAuditLog(
  values: typeof auditLogs.$inferInsert,
  db: DbExecutor = getDb(),
) {
  const [row] = await db
    .insert(auditLogs)
    .values(values)
    .returning({ id: auditLogs.id, createdAt: auditLogs.createdAt });
  return row!;
}

// The newest row per entity among the given actions, with the actor's name.
export async function selectLatestByEntity(
  entityType: string,
  entityIds: string[],
  actions: string[],
  db: DbExecutor = getDb(),
) {
  if (entityIds.length === 0) return [];
  return db
    .selectDistinctOn([auditLogs.entityId], {
      entityId: auditLogs.entityId,
      action: auditLogs.action,
      actorName: users.name,
      metadata: auditLogs.metadata,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorUserId))
    .where(
      and(
        eq(auditLogs.entityType, entityType),
        inArray(auditLogs.entityId, entityIds),
        inArray(auditLogs.action, actions),
      ),
    )
    .orderBy(auditLogs.entityId, desc(auditLogs.createdAt), desc(auditLogs.id));
}

// ---- O-15 Log audit (P3-05, FR-OW-07) ---------------------------------------

export type AuditLogFilter = {
  from: Date;
  to: Date;
  actorUserId?: string | null; // null = the system
  action?: string;
};

const UUID_RE =
  "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$";

// A text column as a uuid, or null when it is not one (no cast error).
const asUuid = (text: SQL) =>
  sql`case when ${text} ~* ${UUID_RE} then (${text})::uuid end`;

function filterWhere(filter: AuditLogFilter) {
  return and(
    gte(auditLogs.createdAt, filter.from),
    lt(auditLogs.createdAt, filter.to),
    filter.actorUserId === null
      ? isNull(auditLogs.actorUserId)
      : filter.actorUserId !== undefined
        ? eq(auditLogs.actorUserId, filter.actorUserId)
        : undefined,
    filter.action !== undefined
      ? eq(auditLogs.action, filter.action)
      : undefined,
  );
}

// The entity's display name where one exists: an order's queue number (for
// orders, payments and refunds), a name or label, a setting's key, or a
// restock's ingredient. Each subquery runs only for its own type.
const entityId = asUuid(sql`${auditLogs.entityId}`);
const entityName = sql<string | null>`case ${auditLogs.entityType}
  when 'order' then (select o.queue_number::text from orders o where o.id = ${entityId})
  when 'payment' then (select o.queue_number::text from payments p
    join orders o on o.id = p.order_id where p.id = ${entityId})
  when 'refund' then (select o.queue_number::text from refunds r
    join orders o on o.id = r.order_id where r.id = ${entityId})
  when 'menu_item' then (select name from menu_items where id = ${entityId})
  when 'category' then (select name from categories where id = ${entityId})
  when 'modifier_group' then (select name from modifier_groups where id = ${entityId})
  when 'modifier_option' then (select name from modifier_options where id = ${entityId})
  when 'ingredient' then (select name from ingredients where id = ${entityId})
  when 'supplier' then (select name from suppliers where id = ${entityId})
  when 'user' then (select name from users where id = ${entityId})
  when 'device' then (select name from devices where id = ${entityId})
  when 'qr_token' then (select label from qr_tokens where id = ${entityId})
  when 'restock' then (select i.name from restocks r
    join ingredients i on i.id = r.ingredient_id where r.id = ${entityId})
  when 'setting' then ${auditLogs.entityId}
end`;

// Whose owner PIN allowed the action: the elevation stored with the entry,
// else the ownerUserId some services record.
const approverId = sql`coalesce(
  (select e.owner_user_id from elevations e
    where e.id = ${asUuid(sql`${auditLogs.metadata}->>'elevationId'`)}),
  ${asUuid(sql`${auditLogs.metadata}->>'ownerUserId'`)}
)`;

// Newest first; `beforeId` continues after that entry ("Muat lagi").
export function selectAuditLogs(
  filter: AuditLogFilter,
  { beforeId, limit }: { beforeId?: number; limit: number },
  db: DbExecutor = getDb(),
) {
  const actor = alias(users, "actor");
  return db
    .select({
      id: auditLogs.id,
      createdAt: auditLogs.createdAt,
      action: auditLogs.action,
      actorUserId: auditLogs.actorUserId,
      actorName: actor.name,
      approverId: sql<string | null>`${approverId}`,
      approverName: sql<
        string | null
      >`(select name from users where id = ${approverId})`,
      deviceName: devices.name,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      entityName,
      reason: auditLogs.reason,
      metadata: auditLogs.metadata,
    })
    .from(auditLogs)
    .leftJoin(actor, eq(actor.id, auditLogs.actorUserId))
    .leftJoin(devices, eq(devices.id, auditLogs.deviceId))
    .where(
      and(
        filterWhere(filter),
        beforeId !== undefined
          ? sql`(${auditLogs.createdAt}, ${auditLogs.id}) <
              (select created_at, id from audit_logs where id = ${beforeId})`
          : undefined,
      ),
    )
    .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
    .limit(limit);
}

export async function countAuditLogs(
  filter: AuditLogFilter,
  db: DbExecutor = getDb(),
) {
  const [row] = await db
    .select({ count: count() })
    .from(auditLogs)
    .where(filterWhere(filter));
  return row?.count ?? 0;
}

// The O-15 "Pelaku" filter: every user, active or not, by name.
export function selectAuditActors(db: DbExecutor = getDb()) {
  return db
    .select({ id: users.id, name: users.name })
    .from(users)
    .orderBy(asc(users.name));
}
