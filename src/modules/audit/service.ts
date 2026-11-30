import type { DbExecutor } from "@/db/client";
import { AppError } from "@/lib/errors";
import * as repo from "./repo";

// Every sensitive action writes one audit row (Tech §9, BR-07). Call audit()
// with the action's transaction (`db`) so the row exists only if the action
// commits. Rows are never changed afterwards.

// Names are "<entity>.<verb>"; add new ones as tasks need them.
export const auditActions = [
  "category.create",
  "category.update",
  "device.register",
  "device.revoke",
  "elevation.grant",
  "ingredient.create",
  "ingredient.update",
  "menu_item.available",
  "menu_item.create",
  "menu_item.groups_update",
  "menu_item.sold_out",
  "menu_item.update",
  "modifier_group.create",
  "modifier_group.update",
  "modifier_option.create",
  "modifier_option.update",
  "order.void",
  "payment.manual_confirm",
  "recipe.update",
  "recommendation.run",
  "refund.process",
  "refund.request",
  "restock.create",
  "setting.update",
  "stock.count",
  "supplier.create",
  "supplier.update",
  "qr_token.create",
  "qr_token.rotate",
  "qr_token.update",
  "user.activate",
  "user.create",
  "user.deactivate",
  "user.pin_reset",
] as const;
export type AuditAction = (typeof auditActions)[number];

export type AuditActor = { userId: string; deviceId: string | null };

export type AuditEntry = {
  action: AuditAction;
  actor: AuditActor | null; // null = the system (worker, webhook)
  entity?: { type: string; id: string };
  reason?: string;
  metadata?: Record<string, unknown>;
};

// Secrets must never reach the audit log (Tech §9); keys are checked at any depth.
const SENSITIVE_KEY = /pin|password|token|secret|cookie|authorization/i;

function assertNoSecrets(value: unknown, path: string) {
  if (value === null || typeof value !== "object") return;
  for (const [key, inner] of Object.entries(value)) {
    if (SENSITIVE_KEY.test(key)) {
      throw new AppError("INTERNAL", {
        details: { reason: `audit metadata must not contain "${path}${key}"` },
      });
    }
    assertNoSecrets(inner, `${path}${key}.`);
  }
}

// `now` is the action's own clock (tests pass one); the database default
// is used otherwise.
export async function audit(
  entry: AuditEntry,
  { db, now }: { db?: DbExecutor; now?: Date } = {},
) {
  const metadata = entry.metadata ?? {};
  assertNoSecrets(metadata, "");
  return repo.insertAuditLog(
    {
      actorUserId: entry.actor?.userId ?? null,
      deviceId: entry.actor?.deviceId ?? null,
      action: entry.action,
      entityType: entry.entity?.type ?? null,
      entityId: entry.entity?.id ?? null,
      reason: entry.reason ?? null,
      metadata,
      createdAt: now,
    },
    db,
  );
}

// The newest of the given actions per entity, with who did it, when, and its
// metadata (S-08 "Ditandai habis oleh Dimas, 17.20"; O-12 void details).
export async function latestAuditByEntity(
  entityType: string,
  entityIds: string[],
  actions: readonly AuditAction[],
  { db }: { db?: DbExecutor } = {},
): Promise<
  Map<
    string,
    {
      action: AuditAction;
      actorName: string | null;
      at: Date;
      metadata: Record<string, unknown>;
    }
  >
> {
  const rows = await repo.selectLatestByEntity(
    entityType,
    entityIds,
    [...actions],
    db,
  );
  return new Map(
    rows.map((row) => [
      row.entityId!,
      {
        action: row.action as AuditAction,
        actorName: row.actorName,
        at: row.createdAt,
        metadata: (row.metadata ?? {}) as Record<string, unknown>,
      },
    ]),
  );
}

// ---- O-15 Log audit (P3-05, FR-OW-07) ---------------------------------------
//
// Read only, for the owner report (reports/service.ts checks the role and
// turns a business day into the time range).

export type AuditLogEntry = {
  id: number;
  at: Date;
  action: string;
  actorUserId: string | null; // null = the system
  actorName: string | null;
  // Whose owner PIN allowed it, when that was someone else.
  approvedByName: string | null;
  deviceName: string | null;
  entity: { type: string; id: string; name: string | null } | null;
  reason: string | null;
  metadata: Record<string, unknown>;
};

export const AUDIT_PAGE_SIZE = 50;

export async function searchAuditLog(
  filter: repo.AuditLogFilter,
  { beforeId }: { beforeId?: number } = {},
): Promise<{ entries: AuditLogEntry[]; total: number; more: boolean }> {
  const [rows, total] = await Promise.all([
    repo.selectAuditLogs(filter, { beforeId, limit: AUDIT_PAGE_SIZE + 1 }),
    repo.countAuditLogs(filter),
  ]);
  const entries = rows.slice(0, AUDIT_PAGE_SIZE).map((row) => ({
    id: row.id,
    at: row.createdAt,
    action: row.action,
    actorUserId: row.actorUserId,
    actorName: row.actorName,
    approvedByName:
      row.approverId && row.approverId !== row.actorUserId
        ? row.approverName
        : null,
    deviceName: row.deviceName,
    entity:
      row.entityType && row.entityId
        ? { type: row.entityType, id: row.entityId, name: row.entityName }
        : null,
    reason: row.reason,
    metadata: row.metadata as Record<string, unknown>,
  }));
  return { entries, total, more: rows.length > AUDIT_PAGE_SIZE };
}

export function listAuditActors(): Promise<{ id: string; name: string }[]> {
  return repo.selectAuditActors();
}
