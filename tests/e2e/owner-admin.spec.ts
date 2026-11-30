import { expect, type Page, test } from "@playwright/test";
import postgres from "postgres";
import { e2eTestDatabaseUrl } from "../integration/databases";

// P3-05 (FR-OW-05, 07, 09; O-13, O-15, O-16). Acceptance: rotating a token
// invalidates old QR codes; revoking a device blocks PIN sign-in on it. Only
// codes, users and devices this spec creates are changed (other specs scan
// "Meja 1" and sign in on their own devices).

const OWNER_EMAIL = "pemilik@e2e.test"; // global-setup.ts
const sql = postgres(e2eTestDatabaseUrl(process.env.TEST_DATABASE_URL!), {
  max: 1,
  onnotice: () => {},
});
test.afterAll(() => sql.end());

async function signIn(page: Page) {
  await page.goto("/owner/login");
  await page.getByLabel("Email").fill(OWNER_EMAIL);
  await page.getByLabel("Kata sandi").fill(process.env.E2E_OWNER_PASSWORD!);
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(
    page.getByRole("heading", { name: "Dasbor", level: 1 }),
  ).toBeVisible();
}

const tokenOf = async (label: string) => {
  const [row] = await sql<{ token: string }[]>`
    select token from qr_tokens where label = ${label}`;
  return row!.token;
};

test("a rotated QR code stops working; the log shows who rotated it", async ({
  page,
  context,
}) => {
  await signIn(page);
  await page.getByRole("link", { name: "Kode QR" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Kode QR", level: 1 }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Tambah kode QR" }).click();
  const add = page.getByRole("dialog", { name: "Tambah kode QR" });
  await add.getByLabel("Nama kode").fill("Teras");
  await add.getByRole("button", { name: "Tambah kode QR" }).click();
  await expect(add).toBeHidden();
  const card = page.getByRole("article", { name: "Teras" });
  await expect(card.getByRole("img", { name: "Kode QR Teras" })).toBeVisible();
  const oldToken = await tokenOf("Teras");
  await expect(card).toContainText(`/o/${oldToken}`);

  // The download is a PNG named after the label.
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    card.getByRole("link", { name: "Unduh PNG Teras" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("kode-qr-teras.png");

  // A customer scans it: the menu opens.
  const customer = await context.newPage();
  await customer.goto(`/o/${oldToken}`);
  await expect(customer.getByLabel("Kategori menu")).toBeVisible();

  // Rotate, asked once more.
  await card.getByRole("button", { name: "Ganti token Teras" }).click();
  const confirm = page.getByRole("dialog", { name: "Ganti token Teras?" });
  await expect(confirm).toContainText("langsung berhenti berfungsi");
  await confirm.getByRole("button", { name: "Ganti token" }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByText("Token Teras sudah diganti.")).toBeVisible();
  const newToken = await tokenOf("Teras");
  expect(newToken).not.toBe(oldToken);
  await expect(card).toContainText(`/o/${newToken}`);

  // The printed code is dead; the new one works.
  await customer.goto(`/o/${oldToken}`);
  await expect(
    customer.getByRole("heading", { name: "Kode QR sudah tidak berlaku" }),
  ).toBeVisible();
  await customer.goto(`/o/${newToken}`);
  await expect(customer.getByLabel("Kategori menu")).toBeVisible();

  // Switched off: C-08 too.
  await card.getByRole("button", { name: "Ubah Teras" }).click();
  const edit = page.getByRole("dialog", { name: "Ubah Teras" });
  await edit.getByRole("switch", { name: "Aktif" }).click();
  await edit.getByRole("button", { name: "Simpan" }).click();
  await expect(edit).toBeHidden();
  await expect(card).toContainText("Nonaktif");
  await customer.goto(`/o/${newToken}`);
  await expect(
    customer.getByRole("heading", { name: "Kode QR sudah tidak berlaku" }),
  ).toBeVisible();
  await customer.close();

  // O-15: filtered to rotations, with the metadata on demand.
  await page.getByRole("link", { name: "Log audit" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Log audit", level: 1 }),
  ).toBeVisible();
  await page.getByLabel("Aksi").selectOption("qr_token.rotate");
  const log = page.getByRole("table", { name: "Log audit" });
  await expect(log.getByRole("row")).toHaveCount(2); // details stay hidden
  const entry = log.getByRole("row").nth(1);
  await expect(entry).toContainText("Teras");
  await expect(page.getByText("Menampilkan 1 dari 1 catatan")).toBeVisible();
  const toggle = entry.getByRole("button", {
    name: /^Metadata qr_token\.rotate/,
  });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(log.getByText('"label": "Teras"')).toBeVisible();
});

test("a revoked device no longer offers PIN sign-in; a deactivated user is gone", async ({
  page,
  browser,
}) => {
  await signIn(page);
  await page
    .getByRole("link", { name: "Pengguna & perangkat" })
    .first()
    .click();

  // This browser becomes a counter tablet, then is revoked.
  await page.getByRole("button", { name: "Daftarkan perangkat ini" }).click();
  const register = page.getByRole("dialog", {
    name: "Daftarkan perangkat ini",
  });
  await register.getByLabel("Nama perangkat").fill("Tablet teras");
  await register.getByRole("button", { name: "Daftarkan" }).click();
  await expect(register).toBeHidden();

  // A new barista to switch off later.
  await page.getByRole("button", { name: "Tambah pengguna" }).click();
  const add = page.getByRole("dialog", { name: "Tambah pengguna" });
  await add.getByLabel("Nama").fill("Gilang");
  await add.getByRole("radio", { name: "Barista" }).check();
  await add.getByLabel("PIN baru").fill("4826");
  await add.getByLabel("Ulangi PIN").fill("4826");
  await add.getByRole("button", { name: "Tambah pengguna" }).click();
  await expect(add).toBeHidden();

  // The tablet: this browser's device cookie, without the owner session
  // (a signed-in owner is sent from /counter/login to /counter).
  const tablet = await browser.newContext({
    baseURL: new URL(page.url()).origin,
  });
  await tablet.addCookies(
    (await page.context().cookies()).filter((c) => c.name === "bb_device"),
  );
  const counter = await tablet.newPage();
  await counter.goto("/counter/login");
  await expect(counter.getByRole("button", { name: /Gilang/ })).toBeVisible();

  // Nonaktifkan, asked once more: Gilang leaves the name grid.
  await page.getByRole("button", { name: "Nonaktifkan Gilang" }).click();
  const off = page.getByRole("dialog", { name: "Nonaktifkan Gilang?" });
  await off.getByRole("button", { name: "Nonaktifkan" }).click();
  await expect(off).toBeHidden();
  await expect(page.getByText("Gilang sudah dinonaktifkan.")).toBeVisible();
  await expect(page.getByRole("row", { name: /Gilang/ })).toContainText(
    "Nonaktif",
  );
  await counter.reload();
  await expect(counter.getByText("Tablet teras")).toBeVisible();
  await expect(counter.getByRole("button", { name: /Gilang/ })).toBeHidden();

  // Cabut: the tablet asks to be registered again.
  await page.getByRole("button", { name: "Cabut Tablet teras" }).click();
  const revoke = page.getByRole("dialog", { name: "Cabut Tablet teras?" });
  await revoke.getByRole("button", { name: "Cabut" }).click();
  await expect(revoke).toBeHidden();
  await expect(page.getByRole("row", { name: /Tablet teras/ })).toContainText(
    "Dicabut",
  );
  await counter.reload();
  await expect(
    counter.getByText("Perangkat ini belum terdaftar", { exact: false }),
  ).toBeVisible();
  await tablet.close();

  const rows = await sql<{ action: string }[]>`
    select action from audit_logs
    where action in ('device.revoke', 'user.deactivate')`;
  expect(rows.map((row) => row.action).sort()).toEqual([
    "device.revoke",
    "user.deactivate",
  ]);
});
