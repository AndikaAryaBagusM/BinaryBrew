import { expect, type Page, test } from "@playwright/test";
import postgres from "postgres";
import { e2eTestDatabaseUrl } from "../integration/databases";

// P3-07 acceptance (FR-CO-09, Flow E9, C-08): the owner switches QR ordering
// off in O-14; customers see "Pemesanan sedang ditutup" on the menu, the cart
// and at checkout; the counter shows "Pesanan QR ditutup" and still takes a
// walk-in order. Switching it back on brings the menu back.

const qrToken = process.env.E2E_QR_TOKEN!;
const OWNER_EMAIL = "pemilik@e2e.test"; // global-setup.ts
const PIN = "1470"; // global-setup.ts: every staff PIN
const sql = postgres(e2eTestDatabaseUrl(process.env.TEST_DATABASE_URL!), {
  max: 1,
  onnotice: () => {},
});
test.afterAll(() => sql.end());

async function ownerSettings(page: Page) {
  await page.goto("/owner/login");
  await page.getByLabel("Email").fill(OWNER_EMAIL);
  await page.getByLabel("Kata sandi").fill(process.env.E2E_OWNER_PASSWORD!);
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(
    page.getByRole("heading", { name: "Dasbor", level: 1 }),
  ).toBeVisible();
  await page.goto("/owner/settings");
  await expect(
    page.getByRole("heading", { name: "Pengaturan", level: 1 }),
  ).toBeVisible();
}

async function setOrdering(page: Page, on: boolean) {
  const toggle = page.getByLabel("Terima pesanan lewat QR");
  await expect(toggle).toBeChecked({ checked: !on });
  await toggle.click();
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page.getByRole("status")).toHaveText("Pengaturan tersimpan.");
}

const closedHeading = (page: Page) =>
  page.getByRole("heading", { name: "Pemesanan sedang ditutup" });

test("switching ordering off closes QR ordering but not the counter", async ({
  page,
  browser,
  baseURL,
}) => {
  // Three browsers and two waits for the 10 s queue poll.
  test.setTimeout(60_000);
  const phone = await browser.newContext({
    viewport: { width: 360, height: 780 },
    isMobile: true,
    hasTouch: true,
  });
  const tablet = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  await tablet.addCookies([
    {
      name: "bb_device",
      value: process.env.E2E_DEVICE_TOKEN!,
      url: baseURL!,
    },
  ]);
  const customer = await phone.newPage();
  const counter = await tablet.newPage();

  try {
    // A customer has a Croissant in the cart while ordering is still on.
    await customer.goto(`/o/${qrToken}`);
    await customer.getByRole("button", { name: "Tambah Croissant" }).click();
    await customer.getByRole("link", { name: /Lihat keranjang/ }).click();
    await expect(customer).toHaveURL(`/o/${qrToken}/cart`);

    await counter.goto("/counter/login");
    await counter.getByRole("button", { name: "Rina" }).click();
    await counter.keyboard.type(PIN);
    await counter.getByRole("button", { name: "Masuk" }).click();
    await expect(
      counter.getByRole("heading", { name: "Antrean" }),
    ).toBeVisible();
    await expect(counter.getByText("Pesanan QR ditutup")).toHaveCount(0);

    await ownerSettings(page);
    await setOrdering(page, false);
    const [row] = await sql<{ value: unknown }[]>`
      select value from settings where key = 'ordering_enabled'`;
    expect(row!.value).toBe(false);

    // Checkout from the open cart: C-08 instead of the cart.
    await customer.getByRole("button", { name: "Bayar dengan QRIS" }).click();
    await expect(closedHeading(customer)).toBeVisible();
    await expect(
      customer.getByText("Kamu tetap bisa pesan langsung di kasir"),
    ).toBeVisible();
    // The menu itself is closed too.
    await customer.goto(`/o/${qrToken}`);
    await expect(closedHeading(customer)).toBeVisible();

    // The counter is told (next queue poll) and still takes a walk-in order.
    await expect(counter.getByText("Pesanan QR ditutup")).toBeVisible({
      timeout: 15_000,
    });
    await counter
      .getByRole("main")
      .getByRole("button", { name: /Croissant/ })
      .click();
    await counter
      .getByRole("region", { name: "Pesanan di kasir" })
      .getByRole("button", { name: /^Bayar/ })
      .click();
    await expect(
      counter.getByRole("dialog", { name: "Minta pelanggan scan QR ini" }),
    ).toBeVisible();

    // Back on: the menu returns, with the cart kept in the browser.
    await setOrdering(page, true);
    await customer.reload();
    await expect(
      customer.getByRole("link", { name: /Lihat keranjang/ }),
    ).toContainText("1 item");
    await expect(counter.getByText("Pesanan QR ditutup")).toHaveCount(0, {
      timeout: 15_000,
    });
  } finally {
    await sql`
      insert into settings (key, value) values ('ordering_enabled', 'true')
      on conflict (key) do update set value = 'true'`;
    await phone.close();
    await tablet.close();
  }
});
