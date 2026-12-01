import {
  type APIRequestContext,
  expect,
  type Page,
  test,
} from "@playwright/test";
import postgres from "postgres";
import { formatQueueNumber } from "@/lib/order-display";
import { e2eTestDatabaseUrl } from "../integration/databases";

// P3-06 acceptance (S-10, FR-QF-06): a barista sees only the queue. After
// sign-in (and on /counter) a barista lands on the kitchen display: three
// columns, no menu, cart, Habis or Restock; Mulai, Siap and Diambil move an
// order. Staff open it from the S-02 user menu and can go back.

const qrToken = process.env.E2E_QR_TOKEN!;
const deviceToken = process.env.E2E_DEVICE_TOKEN!;
const PIN = "1470"; // global-setup.ts: every staff PIN
const sql = postgres(e2eTestDatabaseUrl(process.env.TEST_DATABASE_URL!), {
  max: 1,
  onnotice: () => {},
});
test.afterAll(() => sql.end());

test.beforeAll(async () => {
  // A barista with the staff PIN (the seed has staff only).
  await sql`
    insert into users (name, role, pin_hash)
    select 'Sari', 'barista', pin_hash from users where name = 'Rina'
    and not exists (select 1 from users where name = 'Sari')`;
});

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([
    { name: "bb_device", value: deviceToken, url: baseURL! },
  ]);
});

async function logIn(page: Page, name: string) {
  await page.goto("/counter/login");
  await page.getByRole("button", { name }).click();
  await page.keyboard.type(PIN);
  await page.getByRole("button", { name: "Masuk" }).click();
}

const column = (page: Page, name: RegExp) => page.getByRole("region", { name });

const card = (page: Page, number: number) =>
  page.getByRole("article", { name: `Pesanan ${formatQueueNumber(number)}` });

// A customer orders a Croissant and pays with the mock gateway.
async function customerPays(request: APIRequestContext, baseURL: string) {
  const [item] = await sql<{ id: string }[]>`
    select id from menu_items where name = 'Croissant'`;
  const created = await request.post("/api/public/orders", {
    headers: {
      origin: baseURL,
      "idempotency-key": crypto.randomUUID(),
      "x-forwarded-for": "198.51.100.61",
    },
    data: {
      qrToken,
      clientSession: crypto.randomUUID().replaceAll("-", ""),
      items: [{ menuItemId: item!.id, quantity: 1, modifierOptionIds: [] }],
    },
  });
  expect(created.ok()).toBe(true);
  const { data } = await created.json();
  const paid = await request.post(`/api/dev/mock-pay/${data.payment.id}`, {
    headers: { origin: baseURL },
  });
  expect(paid.ok()).toBe(true);
  const [row] = await sql<{ queue_number: number }[]>`
    select queue_number from orders where public_token = ${data.publicToken}`;
  return row!.queue_number;
}

test("a barista sees only the queue and moves an order through it", async ({
  page,
  request,
  baseURL,
}) => {
  await logIn(page, "Sari");
  await expect(page).toHaveURL("/counter/kitchen");
  await expect(
    page.getByRole("heading", { name: "Dapur", level: 1 }),
  ).toBeVisible();
  await expect(page.getByText("Sari · Barista")).toBeVisible();

  // Only the queue: no POS, sold-out, restock or way back to the Counter.
  await expect(page.getByRole("button", { name: "Habis" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Restock" })).toHaveCount(0);
  await expect(page.getByText("Pesanan di kasir")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Kembali ke kasir" }),
  ).toHaveCount(0);
  // /counter sends a barista back here.
  await page.goto("/counter");
  await expect(page).toHaveURL("/counter/kitchen");

  const number = await customerPays(request, baseURL!);
  const fresh = column(page, /^Baru/);
  const order = card(page, number);
  await expect(
    fresh
      .getByRole("article")
      .filter({ has: page.getByText(formatQueueNumber(number)) }),
  ).toBeVisible();
  await expect(order.getByText("Croissant")).toBeVisible();

  await order.getByRole("button", { name: "Mulai" }).click();
  await expect(
    column(page, /^Disiapkan/).locator("article", {
      hasText: formatQueueNumber(number),
    }),
  ).toBeVisible();
  await order.getByRole("button", { name: "Siap" }).click();
  await expect(
    column(page, /^Siap diambil/).locator("article", {
      hasText: formatQueueNumber(number),
    }),
  ).toBeVisible();
  await order.getByRole("button", { name: "Diambil" }).click();
  await expect(order).toHaveCount(0);

  // The card leaves at once (optimistic); the server follows.
  await expect
    .poll(async () => {
      const [row] = await sql<{ status: string }[]>`
        select status from orders where queue_number = ${number}
        order by created_at desc limit 1`;
      return row!.status;
    })
    .toBe("completed");

  // No idle lock on S-10: "Keluar" signs out.
  await page.getByRole("button", { name: "Keluar" }).click();
  await expect(page).toHaveURL("/counter/login");
});

test("staff open the kitchen display from the user menu and come back", async ({
  page,
}) => {
  await logIn(page, "Dimas");
  await expect(page.getByRole("heading", { name: "Antrean" })).toBeVisible();
  await page.getByRole("button", { name: "Menu staf: Dimas" }).click();
  await page.getByRole("menuitem", { name: "Tampilan dapur" }).click();
  await expect(page).toHaveURL("/counter/kitchen");
  await expect(page.getByText("Dimas · Staf")).toBeVisible();
  await page.getByRole("link", { name: "Kembali ke kasir" }).click();
  await expect(page).toHaveURL("/counter");
  await expect(page.getByRole("heading", { name: "Antrean" })).toBeVisible();
});
