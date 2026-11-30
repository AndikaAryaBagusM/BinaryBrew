import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { e2eTestDatabaseUrl } from "../integration/databases";

// P3-02 (FR-IV-07, FR-IV-08; Schema §5.6): the owner counts two
// ingredients on O-08; the one that differs needs a reason before the save,
// which asks for the owner PIN. Stock becomes the counted value, the ledger
// still adds up, and O-10 shows and highlights the loss.

const OWNER_EMAIL = "pemilik@e2e.test"; // global-setup.ts
const OWNER_PIN = "2580";
const LOST = "Susu UHT";
const MATCHES = "Biji kopi arabika";
const sql = postgres(e2eTestDatabaseUrl(process.env.TEST_DATABASE_URL!), {
  max: 1,
  onnotice: () => {},
});
test.afterAll(() => sql.end());

async function stockOf(name: string) {
  const [row] = await sql<{ stockQty: string }[]>`
    select stock_qty as "stockQty" from ingredients where name = ${name}`;
  return Number(row!.stockQty);
}

test("a count with a difference needs a reason and the PIN, then shows on O-10", async ({
  page,
}) => {
  await page.goto("/owner/login");
  await page.getByLabel("Email").fill(OWNER_EMAIL);
  await page.getByLabel("Kata sandi").fill(process.env.E2E_OWNER_PASSWORD!);
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(
    page.getByRole("heading", { name: "Dasbor", level: 1 }),
  ).toBeVisible();

  await page
    .getByRole("navigation")
    .getByRole("link", { name: "Stock opname" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Stock opname", level: 1 }),
  ).toBeVisible();

  // Whole numbers below what the system holds, so the typed text is plain.
  const lostSystem = await stockOf(LOST);
  const lostCounted = Math.floor(lostSystem) - 150;
  const matches = await stockOf(MATCHES);
  expect(Number.isInteger(matches)).toBe(true);

  const save = page.getByRole("button", { name: "Simpan & masukkan PIN" });
  await expect(save).toBeDisabled();
  await page.getByLabel(`Stok fisik ${MATCHES}`).fill(String(matches));
  await expect(
    page.getByText("1 bahan dihitung · tidak ada selisih"),
  ).toBeVisible();
  await page.getByLabel(`Stok fisik ${LOST}`).fill(String(lostCounted));
  await expect(
    page.getByText("0 dari 1 selisih sudah diberi alasan"),
  ).toBeVisible();
  await expect(page.getByText("Wajib diisi karena ada selisih")).toBeVisible();
  await expect(save).toBeDisabled();

  await page.getByLabel(`Alasan ${LOST}`).selectOption({ label: "Tumpah" });
  await expect(
    page.getByText("1 dari 1 selisih sudah diberi alasan"),
  ).toBeVisible();
  await save.click();
  const pin = page.getByRole("dialog", { name: "Masukkan PIN pemilik" });
  await expect(
    pin.getByText("2 bahan dihitung · 1 selisih disesuaikan"),
  ).toBeVisible();
  await page.keyboard.type(OWNER_PIN);
  await pin.getByRole("button", { name: "Masuk" }).click();
  await expect(pin).toBeHidden();
  await expect(
    page.getByText("Stock opname tersimpan: 2 bahan dihitung, 1 disesuaikan."),
  ).toBeVisible();
  // The rows are blank again, over the new system numbers.
  await expect(page.getByLabel(`Stok fisik ${LOST}`)).toHaveValue("");

  expect(await stockOf(LOST)).toBe(lostCounted);
  expect(await stockOf(MATCHES)).toBe(matches);
  const mismatches = await sql`
    select i.id from ingredients i
    left join stock_movements m on m.ingredient_id = i.id
    group by i.id, i.stock_qty
    having i.stock_qty <> coalesce(sum(m.qty_delta), 0)`;
  expect(mismatches).toHaveLength(0);

  await page.getByRole("link", { name: "Lihat selisih stok" }).click();
  await expect(
    page.getByRole("heading", { name: "Selisih stok", level: 1 }),
  ).toBeVisible();
  await expect(page.getByText(`${LOST} paling banyak selisih`)).toBeVisible();
  const row = page.getByRole("row", { name: new RegExp(`^${LOST}`) });
  await expect(row).toContainText("−150 ml");
  await expect(row).toContainText("Tumpah");
  await expect(
    page.getByRole("row", { name: new RegExp(`^${MATCHES}`) }),
  ).toContainText("0 g");
});
