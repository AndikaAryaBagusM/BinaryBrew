"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { BrandWordmark } from "@/components/brand-wordmark";
import { OrderTracker } from "@/components/order-tracker";
import { StatusChip } from "@/components/status-chip";
import { t, type MessageKey } from "@/i18n";
import { playChime } from "@/lib/chime";
import { cn } from "@/lib/cn";
import { formatQueueNumber, trackerStep } from "@/lib/order-display";
import type { OrderData } from "./order-screen";

// C-06 Status (Design §7): the order number is the only headline, set huge
// in mono on an indigo motif field; then the tracker and the items. At Ready
// the heading and the number turn amber (the signal colour, Design §4.2) in
// place, without reflow, and the phone vibrates and chimes, but only after
// the customer has touched the page (browser rule); the visual change is
// always there (Design §8).

const text: Partial<Record<OrderData["status"], MessageKey>> = {
  paid: "status.preparingText",
  preparing: "status.preparingText",
  ready: "status.readyText",
  completed: "status.completedText",
  voided: "status.voidedText",
};

function useReadyAlert(ready: boolean) {
  const wasReady = useRef(ready);
  useEffect(() => {
    if (ready && !wasReady.current && navigator.userActivation?.hasBeenActive) {
      navigator.vibrate?.([200, 100, 200]);
      playChime();
    }
    wasReady.current = ready;
  }, [ready]);
}

export function StatusView({ order }: { order: OrderData }) {
  const ready = order.status === "ready";
  useReadyAlert(ready);
  const message = text[order.status];

  return (
    <main className="mx-auto flex w-full max-w-120 flex-1 flex-col gap-6 px-4 pt-4 pb-8">
      <BrandWordmark />
      <section
        aria-live="polite"
        className="motif flex flex-col items-center gap-3 overflow-hidden rounded-sheet bg-brand-dark px-4 pt-8 pb-9 text-center text-on-brand"
      >
        {/* The number is the headline. It reads after its label but shows
            above it; the label sits in a fixed-height cell, so the switch to
            Ready does not move the number. At Ready the number is stamped in
            place once (the one authored moment, motion-safe only). */}
        <h1 className="flex flex-col-reverse items-center gap-2">
          <span
            className={cn(
              "flex min-h-8 items-start",
              ready ? "text-h2 text-signal" : "text-label text-on-brand-muted",
            )}
          >
            {t(ready ? "status.readyTitle" : "status.numberLabel")}
          </span>
          {order.queueNumber !== null && (
            <span
              key={ready ? "ready" : "waiting"}
              data-testid="queue-number"
              className={cn(
                "font-mono text-display font-medium",
                ready
                  ? "text-signal motion-safe:animate-stamp"
                  : "text-on-brand",
              )}
            >
              {formatQueueNumber(order.queueNumber)}
            </span>
          )}
        </h1>
        {order.status === "voided" && <StatusChip status="voided" size="l" />}
        {message && (
          <p className="max-w-80 text-body text-balance">{t(message)}</p>
        )}
      </section>

      {order.status !== "voided" && (
        <OrderTracker step={trackerStep(order.status)} />
      )}

      <section className="flex flex-col gap-2 rounded-card bg-surface p-4 shadow-card">
        <h2 className="text-label text-ink">{t("status.itemsTitle")}</h2>
        <ul className="flex flex-col gap-1">
          {order.items.map((item, index) => (
            <li key={index} className="text-body text-ink">
              {item.quantity}× {item.name}
              {item.options.length > 0 && (
                <span className="text-caption text-ink-muted">
                  {" "}
                  · {item.options.join(", ")}
                </span>
              )}
            </li>
          ))}
        </ul>
        <Link
          href={`/s/${order.publicToken}/receipt`}
          className="focus-ring flex min-h-11 items-center self-start rounded-card text-label text-brand underline underline-offset-4"
        >
          {t("status.receiptLink")}
        </Link>
      </section>

      <p className="text-center text-caption text-ink-muted">
        {t("status.autoUpdate")}
      </p>
    </main>
  );
}
