"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/button";
import { t } from "@/i18n";
import { formatRupiah } from "@/lib/money";
import { formatCountdown } from "@/lib/order-display";
import type { OrderData } from "./order-screen";

// C-05 Payment (Design §7): large QR, the exact amount, the countdown and the
// instruction. Nothing else to tap but "Kembali ke keranjang" and, with the
// mock provider only, "Simulasi bayar". Paying is detected by the live page.
export function PaymentView({
  order,
  payment,
  qr,
  remainingMs,
  mockPay,
  onChange,
}: {
  order: OrderData;
  payment: NonNullable<OrderData["payment"]>;
  qr: ReactNode;
  remainingMs: number | null;
  mockPay: boolean;
  onChange: () => Promise<void>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"back" | "pay" | null>(null);
  const [failed, setFailed] = useState(false);

  async function post(url: string): Promise<{ status?: string } | null> {
    setFailed(false);
    try {
      const response = await fetch(url, { method: "POST" });
      if (!response.ok) throw new Error(`${response.status}`);
      return (await response.json()).data;
    } catch {
      setFailed(true);
      return null;
    }
  }

  async function backToCart() {
    setBusy("back");
    const result = await post(`/api/public/orders/${order.publicToken}/cancel`);
    if (result?.status === "expired" && order.menuPath) {
      router.push(`${order.menuPath}/cart`);
      return;
    }
    // Paid meanwhile, or the request failed: show the current state.
    await onChange();
    setBusy(null);
  }

  async function simulatePaid() {
    setBusy("pay");
    await post(`/api/dev/mock-pay/${payment.id}`);
    await onChange();
    setBusy(null);
  }

  // Only the time is in mono; the sentence around it stays in the text face.
  const time = remainingMs === null ? "--:--" : formatCountdown(remainingMs);
  const [beforeTime, afterTime] = t("pay.countdown", { time: "\u0000" }).split(
    "\u0000",
  );

  return (
    // The title, amount and countdown sit on an edge-to-edge indigo band
    // (Design §6.1); the QR stays on a white card overlapping it, so it scans
    // reliably. Everything else follows straight after, with no gap.
    <main className="flex w-full flex-1 flex-col pb-8">
      <section className="motif bg-brand-dark px-4 pt-4 pb-24 text-on-brand">
        <div className="mx-auto flex max-w-112 flex-col">
          <h1 className="text-h1">{t("pay.title")}</h1>
          <p
            data-testid="pay-amount"
            className="mt-4 font-mono text-amount font-medium"
          >
            {formatRupiah(payment.amount)}
          </p>
          <p role="timer" className="mt-1 text-label text-on-brand-muted">
            {beforeTime}
            <span className="font-mono text-on-brand">{time}</span>
            {afterTime}
          </p>
        </div>
      </section>
      <div className="mx-auto flex w-full max-w-120 flex-col items-center gap-4 px-4 text-center">
        <div className="relative z-1 -mt-20 flex w-full justify-center rounded-sheet bg-surface p-4 shadow-dialog">
          {qr}
        </div>
        <p className="text-body text-ink-muted">{t("pay.instruction")}</p>
        {failed && (
          <p role="alert" className="text-body font-semibold text-danger">
            {t("error.generic")}
          </p>
        )}
        <div className="flex w-full flex-col gap-3 pt-2">
          {mockPay && (
            <div className="flex flex-col gap-2 rounded-card border-2 border-dashed border-border-strong p-3">
              <Button
                variant="secondary"
                loading={busy === "pay"}
                disabled={busy !== null}
                onClick={simulatePaid}
              >
                {t("pay.mockPay")}
              </Button>
              <p className="text-caption text-ink-muted">{t("pay.mockNote")}</p>
            </div>
          )}
          {order.menuPath && (
            <Button
              variant="ghost"
              loading={busy === "back"}
              disabled={busy !== null}
              onClick={backToCart}
            >
              {t("pay.backToCart")}
            </Button>
          )}
        </div>
      </div>
    </main>
  );
}
