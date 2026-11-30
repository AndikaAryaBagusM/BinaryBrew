import { and, eq, ne, sql } from "drizzle-orm";
import { type DbExecutor, getDb } from "@/db/client";
import { qrTokens } from "@/db/schema";

// O-16 table and entrance QR codes (P3-05). SQL only; rules live in
// service.ts.

export function selectQrCodes(db: DbExecutor = getDb()) {
  return db
    .select({
      id: qrTokens.id,
      label: qrTokens.label,
      token: qrTokens.token,
      isActive: qrTokens.isActive,
      createdAt: qrTokens.createdAt,
      rotatedAt: qrTokens.rotatedAt,
    })
    .from(qrTokens);
}

export async function selectQrCode(id: string, db: DbExecutor = getDb()) {
  const [row] = await db
    .select({ label: qrTokens.label, token: qrTokens.token })
    .from(qrTokens)
    .where(eq(qrTokens.id, id));
  return row;
}

// Labels are unique ignoring case; one lock serialises the check and write.
export async function lockQrLabels(db: DbExecutor) {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtextextended('qr_tokens.label', 0))`,
  );
}

export async function findQrByLabel(
  label: string,
  exceptId: string | null,
  db: DbExecutor,
) {
  const [row] = await db
    .select({ id: qrTokens.id })
    .from(qrTokens)
    .where(
      and(
        eq(sql`lower(${qrTokens.label})`, label.toLowerCase()),
        exceptId ? ne(qrTokens.id, exceptId) : undefined,
      ),
    );
  return row;
}

export async function lockQrCode(id: string, db: DbExecutor) {
  const [row] = await db
    .select({
      id: qrTokens.id,
      label: qrTokens.label,
      isActive: qrTokens.isActive,
    })
    .from(qrTokens)
    .where(eq(qrTokens.id, id))
    .for("update");
  return row;
}

export async function insertQrCode(
  values: { label: string; token: string; isActive: boolean; now: Date },
  db: DbExecutor,
) {
  const [row] = await db
    .insert(qrTokens)
    .values({
      label: values.label,
      token: values.token,
      isActive: values.isActive,
      createdAt: values.now,
    })
    .returning({ id: qrTokens.id });
  return row!;
}

export async function updateQrCode(
  id: string,
  values: { label?: string; isActive?: boolean },
  db: DbExecutor,
) {
  await db.update(qrTokens).set(values).where(eq(qrTokens.id, id));
}

export async function setQrToken(
  id: string,
  token: string,
  now: Date,
  db: DbExecutor,
) {
  await db
    .update(qrTokens)
    .set({ token, rotatedAt: now })
    .where(eq(qrTokens.id, id));
}
