import { expect, type Page, test } from "@playwright/test";
import postgres from "postgres";
import { e2eTestDatabaseUrl } from "../integration/databases";
import { expectNoSeriousIssues } from "./axe";

// P3-08 (Design §10, Tech §11): every owner page O-01 to O-16, and the
// panels and confirm dialogs on them, pass axe (WCAG 2.1 A and AA) without
// serious or critical issues. Nothing is saved: dialogs close with Escape.

const OWNER_EMAIL = "pemilik@e2e.test"; // global-setup.ts
const sql = postgres(e2eTestDatabaseUrl(process.env.TEST_DATABASE_URL!), {
  max: 1,
  onnotice: () => {},
});
test.afterAll(() => sql.end());

// A paid walk-in order (the owner is a Counter role), so O-12 has a row.
async function paidOrder(page: Page, baseURL: string) {
  const [item] = await sql<{ id: string }[]>`
    select id from menu_items where name = 'Croissant'`;
  const created = await page.request.post("/api/counter/orders", {
    headers: { origin: baseURL, "idempotency-key": crypto.randomUUID() },
    data: {
      clientSession: crypto.randomUUID().replaceAll("-", ""),
      items: [{ menuItemId: item!.id, quantity: 1, modifierOptionIds: [] }],
    },
  });
  expect(created.status()).toBe(201);
  const { data } = await created.json();
  const paid = await page.request.post(`/api/dev/mock-pay/${data.payment.id}`, {
    headers: { origin: baseURL },
  });
  expect(paid.ok()).toBe(true);
}

const PAGES = [
  "dashboard",
  "menu",
  "modifiers",
  "ingredients",
  "restock",
  "stock-count",
  "orders",
  "reports/hpp",
  "reports/variance",
  "recommendations",
  "users",
  "settings",
  "qr",
  "audit",
];

async function go(page: Page, path: string) {
  await page.goto(`/owner/${path}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

async function check(page: Page, screen: string, open: () => Promise<void>) {
  await open();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expectNoSeriousIssues(page, screen);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test("every owner page and dialog passes axe", async ({ page, baseURL }) => {
  test.setTimeout(120_000);
  await page.goto("/owner/login");
  await expect(
    page.getByRole("heading", { name: "Masuk sebagai pemilik" }),
  ).toBeVisible();
  await expectNoSeriousIssues(page, "O-01 login");
  await page.getByLabel("Email").fill(OWNER_EMAIL);
  await page.getByLabel("Kata sandi").fill(process.env.E2E_OWNER_PASSWORD!);
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(
    page.getByRole("heading", { name: "Dasbor", level: 1 }),
  ).toBeVisible();

  await paidOrder(page, baseURL!);

  for (const path of PAGES) {
    await go(page, path);
    await expectNoSeriousIssues(page, `/owner/${path}`);
  }

  await go(page, "menu");
  await check(page, "O-04 item panel", () =>
    page.getByRole("button", { name: "Ubah Croissant" }).click(),
  );

  await go(page, "modifiers");
  await page.getByRole("button", { name: /^Tambahan/ }).click();
  await check(page, "O-05 option panel", () =>
    page
      .getByRole("region", { name: "Tambahan" })
      .getByRole("button", { name: "Ubah Extra shot" })
      .click(),
  );

  await go(page, "ingredients");
  await check(page, "O-06 new ingredient", () =>
    page.getByRole("button", { name: "Tambah bahan" }).click(),
  );
  await check(page, "O-06 edit ingredient", () =>
    page
      .getByRole("button", { name: /^Ubah / })
      .first()
      .click(),
  );
  await check(page, "O-06 suppliers", () =>
    page.getByRole("button", { name: "Pemasok" }).click(),
  );

  // O-12 opens an order as a side card, not a dialog.
  await go(page, "orders");
  await page
    .getByRole("button", { name: /lihat detail$/ })
    .first()
    .click();
  await expect(page.getByRole("region", { name: /^Pesanan / })).toBeVisible();
  await expectNoSeriousIssues(page, "O-12 order detail");

  await go(page, "users");
  await check(page, "O-13 new user", () =>
    page.getByRole("button", { name: "Tambah pengguna" }).click(),
  );
  await check(page, "O-13 deactivate confirm", () =>
    page.getByRole("button", { name: "Nonaktifkan Rina" }).click(),
  );

  await go(page, "qr");
  await check(page, "O-16 new QR code", () =>
    page.getByRole("button", { name: "Tambah kode QR" }).click(),
  );
  await check(page, "O-16 rotate confirm", () =>
    page.getByRole("button", { name: "Ganti token Meja 1" }).click(),
  );
});
