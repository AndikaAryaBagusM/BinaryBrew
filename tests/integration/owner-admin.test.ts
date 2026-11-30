import { and, desc, eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { GET as auditGet } from "@/app/api/owner/audit-logs/route";
import { POST as revokePost } from "@/app/api/owner/devices/[id]/revoke/route";
import { GET as pngGet } from "@/app/api/owner/qr-tokens/[id]/png/route";
import { POST as rotatePost } from "@/app/api/owner/qr-tokens/[id]/rotate/route";
import { PATCH as qrPatch } from "@/app/api/owner/qr-tokens/[id]/route";
import { GET as qrGet, POST as qrPost } from "@/app/api/owner/qr-tokens/route";
import { PATCH as userPatch } from "@/app/api/owner/users/[id]/route";
import { closeSql, getDb } from "@/db/client";
import * as schema from "@/db/schema";
import { audit } from "@/modules/audit/service";
import { SESSION_COOKIE } from "@/modules/auth/cookies";
import {
  counterSignIn,
  createUser as createUserService,
  getSession,
  ownerLogin,
  pinLogin,
  resetAuthRateLimits,
  revokeDevice,
  type SessionUser,
  setUserActive,
} from "@/modules/auth/service";
import {
  createQrCode,
  getPublicMenu,
  listQrCodes,
  rotateQrToken,
  updateQrCode,
} from "@/modules/menu/service";
import { getAuditLogReport } from "@/modules/reports/service";
import { createDevice, createUser, unique } from "./auth-fixtures";

// P3-05 (FR-OW-04, 05, 07, 09): O-13 deactivate and revoke, O-16 QR codes,
// O-15 audit viewer. Acceptance: rotating a token invalidates old QR codes;
// revoking a device blocks PIN login.

afterAll(() => closeSql());
beforeEach(() => resetAuthRateLimits());

let owner: SessionUser;
let ownerToken: string;
let staffToken: string;
beforeAll(async () => {
  const ownerRow = await createUser({ role: "owner" });
  const login = await ownerLogin({
    email: ownerRow.email!,
    password: ownerRow.password,
    ip: unique("ip"),
  });
  owner = login.user;
  ownerToken = login.token;
  const staff = await createUser({ role: "staff", pin: "135790" });
  const device = await createDevice();
  staffToken = (
    await pinLogin({
      userId: staff.id,
      pin: staff.pin,
      deviceToken: device.token,
      ip: unique("ip"),
    })
  ).token;
});

const BASE = "http://localhost:3000";

function request(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH";
    body?: unknown;
    session?: string;
    origin?: string | null;
  } = {},
) {
  const headers = new Headers({
    host: new URL(BASE).host,
    "content-type": "application/json",
    "x-forwarded-for": unique("ip"),
  });
  const origin = options.origin === undefined ? BASE : options.origin;
  if (origin) headers.set("origin", origin);
  if (options.session) {
    headers.set("cookie", `${SESSION_COOKIE}=${options.session}`);
  }
  return new NextRequest(`${BASE}${path}`, {
    method: options.method ?? "POST",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

const params = <T>(value: T) => ({ params: Promise.resolve(value) });

async function lastAudit(action: string, entityId: string) {
  const [row] = await getDb()
    .select()
    .from(schema.auditLogs)
    .where(
      and(
        eq(schema.auditLogs.action, action),
        eq(schema.auditLogs.entityId, entityId),
      ),
    )
    .orderBy(desc(schema.auditLogs.id))
    .limit(1);
  return row;
}

const tokenOf = async (id: string) => {
  const [row] = await getDb()
    .select({ token: schema.qrTokens.token })
    .from(schema.qrTokens)
    .where(eq(schema.qrTokens.id, id));
  return row!.token;
};

const signIn = (userId: string, pin: string, deviceToken: string) =>
  pinLogin({ userId, pin, deviceToken, ip: unique("ip") });

describe("device revoke (FR-OW-05, acceptance)", () => {
  it("revoking a device blocks PIN login and signs everyone on it out", async () => {
    const user = await createUser({ role: "barista", pin: "2468" });
    const device = await createDevice();
    const other = await createDevice();
    const { token } = await signIn(user.id, "2468", device.token);
    const elsewhere = await signIn(user.id, "2468", other.token);

    expect(await revokeDevice(owner, device.id)).toEqual({
      id: device.id,
      changed: true,
    });
    expect(await getSession(token)).toBeNull();
    await expect(signIn(user.id, "2468", device.token)).rejects.toMatchObject({
      code: "DEVICE_NOT_REGISTERED",
    });
    // Only that device: the user still works on another one.
    expect(await getSession(elsewhere.token)).not.toBeNull();

    const row = await lastAudit("device.revoke", device.id);
    expect(row?.metadata).toEqual({
      name: device.name,
      kind: device.kind,
      sessionsEnded: 1,
    });
    // Twice changes nothing and writes no second entry.
    expect(await revokeDevice(owner, device.id)).toEqual({
      id: device.id,
      changed: false,
    });
    const rows = await getDb()
      .select()
      .from(schema.auditLogs)
      .where(eq(schema.auditLogs.entityId, device.id));
    expect(rows.filter((r) => r.action === "device.revoke")).toHaveLength(1);
  });

  it("route: owner only, same origin, 404 for an unknown device", async () => {
    const device = await createDevice();
    const path = `/api/owner/devices/${device.id}/revoke`;
    const asStaff = await revokePost(
      request(path, { session: staffToken }),
      params({ id: device.id }),
    );
    expect(asStaff.status).toBe(403);
    const crossOrigin = await revokePost(
      request(path, { session: ownerToken, origin: "https://evil.test" }),
      params({ id: device.id }),
    );
    expect(crossOrigin.status).toBe(403);
    const missing = crypto.randomUUID();
    const unknown = await revokePost(
      request(`/api/owner/devices/${missing}/revoke`, { session: ownerToken }),
      params({ id: missing }),
    );
    expect(unknown.status).toBe(404);
    const ok = await revokePost(
      request(path, { session: ownerToken }),
      params({ id: device.id }),
    );
    expect(ok.status).toBe(200);
    expect((await ok.json()).data).toEqual({ id: device.id, changed: true });
  });
});

describe("user deactivate (FR-OW-05)", () => {
  it("deactivating ends sessions, hides the name and refuses the PIN; reactivating restores it", async () => {
    const user = await createUser({ role: "staff", pin: "9753" });
    const device = await createDevice();
    const { token } = await signIn(user.id, "9753", device.token);

    await setUserActive(owner, { userId: user.id, isActive: false });
    expect(await getSession(token)).toBeNull();
    expect(
      (await counterSignIn(device.token)).users.map((u) => u.id),
    ).not.toContain(user.id);
    await expect(signIn(user.id, "9753", device.token)).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
    });
    expect((await lastAudit("user.deactivate", user.id))?.metadata).toEqual({
      name: user.name,
      role: "staff",
      sessionsEnded: 1,
    });

    await setUserActive(owner, { userId: user.id, isActive: true });
    expect((await signIn(user.id, "9753", device.token)).user.userId).toBe(
      user.id,
    );
    expect(await lastAudit("user.activate", user.id)).toBeDefined();
  });

  it("the owner account cannot be deactivated; a name taken meanwhile blocks reactivating", async () => {
    await expect(
      setUserActive(owner, { userId: owner.userId, isActive: false }),
    ).rejects.toMatchObject({ code: "OWNER_ACCOUNT" });

    const name = unique("Rina");
    const old = await createUserService(owner, {
      name,
      role: "barista",
      pin: "1357",
    });
    await setUserActive(owner, { userId: old.id, isActive: false });
    await createUserService(owner, { name, role: "staff", pin: "2468" });
    await expect(
      setUserActive(owner, { userId: old.id, isActive: true }),
    ).rejects.toMatchObject({ code: "NAME_TAKEN" });
  });

  it("route: owner only, validated, 409 for the owner", async () => {
    const user = await createUser({ role: "barista" });
    const path = `/api/owner/users/${user.id}`;
    const asStaff = await userPatch(
      request(path, {
        method: "PATCH",
        body: { isActive: false },
        session: staffToken,
      }),
      params({ id: user.id }),
    );
    expect(asStaff.status).toBe(403);
    const bad = await userPatch(
      request(path, {
        method: "PATCH",
        body: { isActive: "no" },
        session: ownerToken,
      }),
      params({ id: user.id }),
    );
    expect(bad.status).toBe(400);
    const self = await userPatch(
      request(`/api/owner/users/${owner.userId}`, {
        method: "PATCH",
        body: { isActive: false },
        session: ownerToken,
      }),
      params({ id: owner.userId }),
    );
    expect(self.status).toBe(409);
    expect((await self.json()).error.code).toBe("OWNER_ACCOUNT");
    const ok = await userPatch(
      request(path, {
        method: "PATCH",
        body: { isActive: false },
        session: ownerToken,
      }),
      params({ id: user.id }),
    );
    expect((await ok.json()).data).toEqual({ id: user.id, changed: true });
  });
});

describe("QR codes (FR-OW-09, acceptance)", () => {
  it("rotating a token invalidates the old QR code; the new one works", async () => {
    const { id } = await createQrCode(owner, { label: unique("Meja") });
    const oldToken = await tokenOf(id);
    expect((await getPublicMenu(oldToken)).shopName).toBeTruthy();
    const before = (await listQrCodes(owner)).find((c) => c.id === id)!;

    const rotated = await rotateQrToken(owner, id);
    const newToken = await tokenOf(id);
    expect(newToken).not.toBe(oldToken);
    expect(rotated.url).toBe(new URL(`/o/${newToken}`, BASE).toString());
    await expect(getPublicMenu(oldToken)).rejects.toMatchObject({
      code: "QR_INVALID",
    });
    expect((await getPublicMenu(newToken)).shopName).toBeTruthy();

    const after = (await listQrCodes(owner)).find((c) => c.id === id)!;
    expect(after.url).not.toBe(before.url);
    expect(after.rotatedAt).toBeInstanceOf(Date);
    const row = await lastAudit("qr_token.rotate", id);
    expect(row?.metadata).toEqual({ label: before.label });
    // Never the token itself.
    expect(JSON.stringify(row)).not.toContain(oldToken);
    expect(JSON.stringify(row)).not.toContain(newToken);
  });

  it("a switched-off code shows C-08 until switched on; labels are unique", async () => {
    const label = unique("Pintu");
    const { id } = await createQrCode(owner, { label });
    const token = await tokenOf(id);
    expect(await updateQrCode(owner, id, { isActive: false })).toEqual({
      id,
      changed: ["isActive"],
    });
    await expect(getPublicMenu(token)).rejects.toMatchObject({
      code: "QR_INVALID",
    });
    await updateQrCode(owner, id, { isActive: true, label: `${label} baru` });
    expect((await getPublicMenu(token)).shopName).toBeTruthy();
    expect((await lastAudit("qr_token.update", id))?.metadata).toEqual({
      label,
      changes: {
        isActive: { from: false, to: true },
        label: { from: label, to: `${label} baru` },
      },
    });
    await expect(
      createQrCode(owner, { label: `${label} BARU` }),
    ).rejects.toMatchObject({ code: "NAME_TAKEN" });
  });

  it("lists active codes first in label order, numbers in order", async () => {
    const prefix = unique("Lantai");
    const ten = await createQrCode(owner, { label: `${prefix} 10` });
    const two = await createQrCode(owner, { label: `${prefix} 2` });
    const off = await createQrCode(owner, {
      label: `${prefix} 1`,
      isActive: false,
    });
    const ids = (await listQrCodes(owner)).map((c) => c.id);
    expect(ids.indexOf(two.id)).toBeLessThan(ids.indexOf(ten.id));
    expect(ids.indexOf(ten.id)).toBeLessThan(ids.indexOf(off.id));
  });

  it("routes: owner only, same origin, PNG download, no-store", async () => {
    const asStaff = await qrGet(
      request("/api/owner/qr-tokens", { method: "GET", session: staffToken }),
    );
    expect(asStaff.status).toBe(403);

    const created = await qrPost(
      request("/api/owner/qr-tokens", {
        body: { label: unique("Teras") },
        session: ownerToken,
      }),
    );
    expect(created.status).toBe(201);
    const { id } = (await created.json()).data;
    const blank = await qrPost(
      request("/api/owner/qr-tokens", {
        body: { label: "  " },
        session: ownerToken,
      }),
    );
    expect(blank.status).toBe(400);

    const list = await qrGet(
      request("/api/owner/qr-tokens", { method: "GET", session: ownerToken }),
    );
    expect(list.headers.get("cache-control")).toBe("no-store");
    const code = (await list.json()).data.codes.find(
      (c: { id: string }) => c.id === id,
    );
    expect(code.url).toBe(new URL(`/o/${await tokenOf(id)}`, BASE).toString());
    expect(code.preview.path).toMatch(/^M\d/);

    const png = await pngGet(
      request(`/api/owner/qr-tokens/${id}/png`, {
        method: "GET",
        session: ownerToken,
      }),
      params({ id }),
    );
    expect(png.status).toBe(200);
    expect(png.headers.get("content-type")).toBe("image/png");
    expect(png.headers.get("content-disposition")).toMatch(
      /^attachment; filename="kode-qr-teras-[a-z0-9-]+\.png"$/,
    );
    const bytes = new Uint8Array(await png.arrayBuffer());
    expect([...bytes.slice(1, 4)]).toEqual([0x50, 0x4e, 0x47]); // "PNG"

    const crossOrigin = await rotatePost(
      request(`/api/owner/qr-tokens/${id}/rotate`, {
        session: ownerToken,
        origin: "https://evil.test",
      }),
      params({ id }),
    );
    expect(crossOrigin.status).toBe(403);
    const rotated = await rotatePost(
      request(`/api/owner/qr-tokens/${id}/rotate`, { session: ownerToken }),
      params({ id }),
    );
    expect(rotated.status).toBe(200);

    const empty = await qrPatch(
      request(`/api/owner/qr-tokens/${id}`, {
        method: "PATCH",
        body: {},
        session: ownerToken,
      }),
      params({ id }),
    );
    expect(empty.status).toBe(400);
    const missing = crypto.randomUUID();
    const unknown = await qrPatch(
      request(`/api/owner/qr-tokens/${missing}`, {
        method: "PATCH",
        body: { isActive: false },
        session: ownerToken,
      }),
      params({ id: missing }),
    );
    expect(unknown.status).toBe(404);
  });
});

describe("audit viewer (FR-OW-07)", () => {
  // A business day no other test writes to (12.00 WIB is 05.00 UTC).
  const DAY = "2032-03-10";
  const at = (hhmm: string) => new Date(`${DAY}T${hhmm}:00+07:00`);
  const now = at("21:00");
  let staff: { id: string; name: string };
  let qrId: string;
  let qrLabel: string;

  beforeAll(async () => {
    staff = await createUser({ role: "staff" });
    qrLabel = unique("Meja");
    ({ id: qrId } = await createQrCode(
      owner,
      { label: qrLabel },
      { now: at("09:00") },
    ));
    await rotateQrToken(owner, qrId, { now: at("10:00") });
    await audit(
      {
        action: "order.void",
        actor: { userId: staff.id, deviceId: null },
        reason: "Pelanggan berubah pikiran",
        metadata: { ownerUserId: owner.userId, elevationId: "el_8f2c19" },
      },
      { now: at("11:00") },
    );
    await audit(
      {
        action: "setting.update",
        actor: null,
        entity: { type: "setting", id: "order_expiry_minutes" },
        metadata: { from: 15, to: 10 },
      },
      { now: at("12:00") },
    );
    // The next business day starts at 04.00: this one belongs to DAY.
    await audit(
      { action: "setting.update", actor: null, metadata: {} },
      { now: new Date("2032-03-11T03:30:00+07:00") },
    );
    // And this one to the day before.
    await audit(
      { action: "setting.update", actor: null, metadata: {} },
      { now: new Date(`${DAY}T03:30:00+07:00`) },
    );
  });

  it("one business day, newest first, with names resolved", async () => {
    const report = await getAuditLogReport(owner, { date: DAY }, { now });
    expect(report.today).toBe(DAY);
    expect(report.total).toBe(5);
    expect(report.entries.map((e) => e.action)).toEqual([
      "setting.update",
      "setting.update",
      "order.void",
      "qr_token.rotate",
      "qr_token.create",
    ]);
    const [late, setting, voided, rotate] = report.entries;
    expect(late!.at).toEqual(new Date("2032-03-11T03:30:00+07:00"));
    expect(setting).toMatchObject({
      actorUserId: null,
      actorName: null,
      entity: {
        type: "setting",
        id: "order_expiry_minutes",
        name: "order_expiry_minutes",
      },
    });
    expect(voided).toMatchObject({
      actorName: staff.name,
      approvedByName: owner.name,
      reason: "Pelanggan berubah pikiran",
      entity: null,
    });
    expect(rotate).toMatchObject({
      actorName: owner.name,
      approvedByName: null,
      entity: { type: "qr_token", id: qrId, name: qrLabel },
    });
    expect(report.actions).toContain("qr_token.rotate");
    expect(report.actors.map((a) => a.id)).toContain(staff.id);
  });

  it("filters by actor, the system and action", async () => {
    const byStaff = await getAuditLogReport(
      owner,
      { date: DAY, actor: staff.id },
      { now },
    );
    expect(byStaff.entries.map((e) => e.action)).toEqual(["order.void"]);
    const system = await getAuditLogReport(
      owner,
      { date: DAY, actor: "system" },
      { now },
    );
    expect(system.total).toBe(2);
    const rotations = await getAuditLogReport(
      owner,
      { date: DAY, action: "qr_token.rotate" },
      { now },
    );
    expect(rotations.entries).toHaveLength(1);
  });

  it("pages 50 at a time with a cursor; a later day is refused", async () => {
    const day = "2032-04-01";
    for (let i = 0; i < 52; i++) {
      await audit(
        { action: "setting.update", actor: null, metadata: { i } },
        { now: new Date(`${day}T10:00:00+07:00`) }, // same time: id breaks ties
      );
    }
    const first = await getAuditLogReport(
      owner,
      { date: day },
      { now: new Date(`${day}T20:00:00+07:00`) },
    );
    expect(first.total).toBe(52);
    expect(first.entries).toHaveLength(50);
    expect(first.nextBefore).toBe(first.entries.at(-1)!.id);
    const second = await getAuditLogReport(
      owner,
      { date: day, before: first.nextBefore! },
      { now: new Date(`${day}T20:00:00+07:00`) },
    );
    expect(second.entries.map((e) => e.metadata.i)).toEqual([1, 0]);
    expect(second.nextBefore).toBeNull();

    await expect(
      getAuditLogReport(owner, { date: "2032-03-11" }, { now }),
    ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  });

  it("route: owner only, validated, no-store", async () => {
    const asStaff = await auditGet(
      request("/api/owner/audit-logs", { method: "GET", session: staffToken }),
    );
    expect(asStaff.status).toBe(403);
    for (const query of [
      "action=order.delete",
      "actor=someone",
      "before=-1",
      "date=10-03-2032",
    ]) {
      const response = await auditGet(
        request(`/api/owner/audit-logs?${query}`, {
          method: "GET",
          session: ownerToken,
        }),
      );
      expect(response.status).toBe(400);
    }
    const ok = await auditGet(
      // Empty filters are ignored; the route uses the real clock (today).
      request("/api/owner/audit-logs?actor=&action=", {
        method: "GET",
        session: ownerToken,
      }),
    );
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toBe("no-store");
    const { data } = await ok.json();
    expect(data.date).toBe(data.today);
    expect(
      await auditGet(
        request(`/api/owner/audit-logs?date=${DAY}`, {
          method: "GET",
          session: ownerToken,
        }),
      ).then((r) => r.status),
    ).toBe(400); // a later day than today
  });
});
