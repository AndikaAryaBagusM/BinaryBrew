import { expect, type Page, test } from "@playwright/test";
import postgres from "postgres";
import { e2eTestDatabaseUrl } from "../integration/databases";
import { expectNoSeriousIssues } from "./axe";

// P3-08 (Design §10, Tech §11): every Counter screen, dialog and overlay
// passes axe (WCAG 2.1 A and AA) without serious or critical issues: S-01,
// S-02 with an order, the user menu, S-03, S-04, S-06, S-07, S-08, S-09, the
// lock overlay and S-10.

const deviceToken = process.env.E2E_DEVICE_TOKEN!;
const PIN = "1470"; // global-setup.ts: every staff PIN
const sql = postgres(e2eTestDatabaseUrl(process.env.TEST_DATABASE_URL!), {
  max: 1,
  onnotice: () => {},
});
test.afterAll(() => sql.end());

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([
    { name: "bb_device", value: deviceToken, url: baseURL! },
  ]);
});

// A paid self-order, so the queue has a card.
async function paidOrder(page: Page, baseURL: string) {
  const [item] = await sql<{ id: string }[]>`
    select id from menu_items where name = 'Croissant'`;
  const created = await page.request.post("/api/public/orders", {
    headers: {
      origin: baseURL,
      "idempotency-key": crypto.randomUUID(),
      "x-forwarded-for": "198.51.100.91",
    },
    data: {
      qrToken: process.env.E2E_QR_TOKEN!,
      clientSession: crypto.randomUUID().replaceAll("-", ""),
      items: [{ menuItemId: item!.id, quantity: 1, modifierOptionIds: [] }],
    },
  });
  expect(created.ok()).toBe(true);
  const { data } = await created.json();
  const paid = await page.request.post(`/api/dev/mock-pay/${data.payment.id}`, {
    headers: { origin: baseURL },
  });
  expect(paid.ok()).toBe(true);
}

const tile = (page: Page, name: string) =>
  page.getByRole("main").getByRole("button", { name: new RegExp(name) });

async function closeDialog(page: Page) {
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test("every Counter screen and dialog passes axe", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(90_000);
  await paidOrder(page, baseURL!);

  await page.goto("/counter/login");
  await expect(page.getByRole("button", { name: "Rina" })).toBeVisible();
  await expectNoSeriousIssues(page, "S-01 names");
  await page.getByRole("button", { name: "Rina" }).click();
  await expectNoSeriousIssues(page, "S-01 PIN");
  await page.keyboard.type(PIN);
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(page.getByRole("heading", { name: "Antrean" })).toBeVisible();
  await expect(page.getByRole("article").first()).toBeVisible();
  await expectNoSeriousIssues(page, "S-02 with an order");

  await page.getByRole("button", { name: "Menu staf: Rina" }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await expectNoSeriousIssues(page, "S-02 user menu");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);

  await page
    .getByRole("article")
    .first()
    .click({ position: { x: 20, y: 20 } });
  await expect(page.getByRole("dialog")).toBeVisible();
  await expectNoSeriousIssues(page, "S-06 order detail");
  await closeDialog(page);

  await page.getByRole("banner").getByRole("button", { name: "Habis" }).click();
  await expect(
    page.getByRole("dialog", { name: "Ketersediaan menu" }),
  ).toBeVisible();
  await expectNoSeriousIssues(page, "S-08 availability");
  await closeDialog(page);

  await page.getByRole("button", { name: "Restock" }).click();
  await expect(
    page.getByRole("dialog", { name: "Catat restock" }),
  ).toBeVisible();
  await expectNoSeriousIssues(page, "S-09 restock");
  await closeDialog(page);

  await tile(page, "Roti Bakar").click();
  await expect(page.getByRole("dialog", { name: "Roti Bakar" })).toBeVisible();
  await expectNoSeriousIssues(page, "S-03 options");
  await closeDialog(page);

  await tile(page, "Croissant").click();
  await expectNoSeriousIssues(page, "S-02 with a cart");
  await page
    .getByRole("region", { name: "Pesanan di kasir" })
    .getByRole("button", { name: /^Bayar/ })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Minta pelanggan scan QR ini" }),
  ).toBeVisible();
  await expectNoSeriousIssues(page, "S-04 payment");
  await page
    .getByRole("button", { name: "Pelanggan bayar lewat QR kios" })
    .click();
  await expect(page.getByLabel(/^Referensi pembayaran/)).toBeVisible();
  await expectNoSeriousIssues(page, "S-07 manual payment");

  await page.goto("/counter");
  await page.getByRole("button", { name: "Menu staf: Rina" }).click();
  await page.getByRole("menuitem", { name: /Kunci/ }).click();
  await expect(
    page.getByRole("dialog", { name: "Layar terkunci" }),
  ).toBeVisible();
  await expectNoSeriousIssues(page, "S-02 lock overlay");

  await page.goto("/counter/kitchen");
  await expect(page.getByRole("heading", { name: "Dapur" })).toBeVisible();
  await expectNoSeriousIssues(page, "S-10 kitchen display");
});
