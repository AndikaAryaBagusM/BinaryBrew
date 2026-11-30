import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { e2eTestDatabaseUrl } from "../integration/databases";

// P3-04 (FR-RC-08, FR-RC-09, O-11): the owner sees the rules global-setup
// copied in, changes a weight, promotes an item and recalculates. The e2e
// database has far fewer than 300 paid orders, so the run is skipped and
// the old rules stay.

const OWNER_EMAIL = "pemilik@e2e.test"; // global-setup.ts
const sql = postgres(e2eTestDatabaseUrl(process.env.TEST_DATABASE_URL!), {
  max: 1,
  onnotice: () => {},
});
test.afterAll(() => sql.end());

const setting = async (key: string) => {
  const [row] = await sql<{ value: unknown }[]>`
    select value from settings where key = ${key}`;
  return row?.value;
};

test("the owner tunes and recalculates the recommendations", async ({
  page,
}) => {
  const promoteBefore = await setting("reco_promote_weight");
  await page.goto("/owner/login");
  await page.getByLabel("Email").fill(OWNER_EMAIL);
  await page.getByLabel("Kata sandi").fill(process.env.E2E_OWNER_PASSWORD!);
  await page.getByRole("button", { name: "Masuk" }).click();
  await expect(
    page.getByRole("heading", { name: "Dasbor", level: 1 }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Rekomendasi" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Rekomendasi", level: 1 }),
  ).toBeVisible();

  // The two rules global-setup copied in, strongest first.
  const rules = page.getByRole("table", { name: "Aturan teratas" });
  await expect(rules.getByRole("row")).toHaveCount(3);
  await expect(rules.getByRole("row").nth(1)).toContainText(
    "Kopi Susu Gula Aren",
  );
  await expect(rules.getByRole("row").nth(1)).toContainText("Croissant");
  await expect(rules.getByRole("row").nth(1)).toContainText("0,108");

  // A weight: refused when not a number, saved when it is.
  const settings = page.getByRole("region", { name: "Pengaturan" });
  const weight = settings.getByLabel("Bobot promosi");
  await weight.fill("banyak");
  await settings.getByRole("button", { name: "Simpan" }).click();
  await expect(settings.getByText("Masukkan angka 0–10.")).toBeVisible();
  await weight.fill("0,7");
  await settings.getByRole("button", { name: "Simpan" }).click();
  await expect(
    settings.getByText("Pengaturan rekomendasi disimpan."),
  ).toBeVisible();
  expect(await setting("reco_promote_weight")).toBe(0.7);

  // Promote an item and take it back (other specs expect none promoted).
  const promoted = page.getByRole("region", {
    name: "Menu yang dipromosikan",
  });
  const brownie = promoted.getByRole("switch", { name: "Brownie" });
  await brownie.click();
  await expect(brownie).toHaveAttribute("aria-checked", "true");
  const [row] = await sql<{ is_promoted: boolean }[]>`
    select is_promoted from menu_items where name = 'Brownie'`;
  expect(row!.is_promoted).toBe(true);
  await promoted.getByRole("switch", { name: "Brownie" }).click();
  await expect(
    promoted.getByRole("switch", { name: "Brownie" }),
  ).toHaveAttribute("aria-checked", "false");

  // Recalculate: too few orders, so the rules stay.
  await page.getByRole("button", { name: "Hitung ulang sekarang" }).click();
  await expect(
    page.getByText(/^Data belum cukup: \d+ dari min\. 300 pesanan/),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("status").first()).toContainText(
    "data belum cukup",
  );
  await expect(rules.getByRole("row")).toHaveCount(3);

  // The performance period.
  // Scoped: the Dasbor page stays hidden in the DOM with its own select.
  await page
    .getByRole("region", { name: "Performa 7 hari" })
    .getByLabel("Periode")
    .selectOption("30d");
  await expect(
    page.getByRole("heading", { name: "Performa 30 hari" }),
  ).toBeVisible();

  await sql`update settings set value = ${sql.json(promoteBefore as number)}
    where key = 'reco_promote_weight'`;
});
