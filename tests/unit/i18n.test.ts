import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { t } from "@/i18n";
import messages from "@/i18n/id.json";

// Rows of the docs/04 §9 table: | `key` | Text |
function docMessages(): [key: string, text: string][] {
  const doc = readFileSync("docs/04-design-brief.md", "utf8");
  const section = doc.slice(
    doc.indexOf("## 9. Content and microcopy"),
    doc.indexOf("## 10."),
  );
  return [...section.matchAll(/^\| `([\w.]+)` \| (.+?) \|$/gm)].map((match) => [
    match[1]!,
    match[2]!.trim(),
  ]);
}

describe("id.json matches docs/04 §9", () => {
  const rows = docMessages();

  it("finds the table in the design brief", () => {
    expect(rows.length).toBeGreaterThanOrEqual(35);
  });

  it.each(rows)("%s = %s", (key, text) => {
    expect(messages).toHaveProperty([key], text);
  });
});

describe("t()", () => {
  it("returns plain messages", () => {
    expect(t("cart.payQris")).toBe("Bayar dengan QRIS");
  });

  it("fills placeholders", () => {
    expect(t("pay.countdown", { time: "09:41" })).toBe("Bayar dalam 09:41");
    expect(t("counter.pinWrong", { n: 3 })).toBe(
      "PIN salah. Sisa percobaan: 3",
    );
    expect(t("pin.progress", { entered: 2 })).toBe("2 digit dimasukkan");
  });

  it("throws when a placeholder has no value", () => {
    expect(() => t("pay.countdown")).toThrow('Missing parameter "time"');
  });

  it("has no empty messages", () => {
    for (const [key, text] of Object.entries(messages)) {
      expect(text.trim(), key).not.toBe("");
    }
  });
});

// P3-08 copy review (CLAUDE.md, Design §9): customers are "kamu", the owner
// is "Anda". The error.*, auth.*, common.* and pin.* messages are shared by
// every surface and Counter staff copy has no fixed form, so they are not
// checked here.
describe("tone of address", () => {
  const entries = Object.entries(messages) as [string, string][];
  const customer = entries.filter(([key]) =>
    /^(menu|cart|checkout|reco|pay|status|receipt|edge|board)\./.test(key),
  );
  const owner = entries.filter(([key]) => key.startsWith("owner."));

  it("finds both groups", () => {
    expect(customer.length).toBeGreaterThan(50);
    expect(owner.length).toBeGreaterThan(400);
  });

  it('never calls a customer "Anda"', () => {
    expect(customer.filter(([, text]) => /\bAnda\b/i.test(text))).toEqual([]);
  });

  it('never calls the owner "kamu" (nor "-mu")', () => {
    expect(
      owner.filter(([, text]) => /\bkamu\b|\b\w+mu\b/i.test(text)),
    ).toEqual([]);
  });
});
