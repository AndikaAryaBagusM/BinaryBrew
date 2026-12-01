"use client";

import { ArrowLeft, LogOut, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useId } from "react";
import { BrandWordmark } from "@/components/brand-wordmark";
import { Button } from "@/components/button";
import { OrderCard } from "@/components/order-card";
import { type MessageKey, t } from "@/i18n";
import { orderAgeMinutes, type QueueStatus } from "@/lib/counter-queue";
import { useLocalStore } from "@/lib/local-store";
import { roleLabel } from "@/lib/role-label";
import type { UserRole } from "@/modules/auth/service";
import { clearCounterCart } from "../counter-cart";
import {
  type CounterOrderData,
  type CounterQueueData,
  muteStore,
  useCounterQueue,
  useNow,
} from "../use-counter-queue";
import { lockStore } from "../use-idle-lock";
import { QrClosedBadge } from "../qr-closed-badge";

// S-10 Kitchen display (P3-06, FR-QF-06; Figma 16:3205, Design §6.2): only
// the queue, as three columns (Baru, Disiapkan, Siap diambil), oldest first,
// each card with its one step forward. No menu, cart or order detail. Same
// live queue as S-02 (use-counter-queue.ts). No idle lock here (P3-06
// decision): the screen stays signed in until "Keluar".

const columns: { status: QueueStatus; title: MessageKey }[] = [
  { status: "paid", title: "counter.kitchenPaid" },
  { status: "preparing", title: "counter.kitchenPreparing" },
  { status: "ready", title: "counter.kitchenReady" },
];

export function KitchenScreen({
  user,
  initial,
}: {
  user: { name: string; role: UserRole };
  initial: CounterQueueData;
}) {
  const router = useRouter();
  const muted = useLocalStore(muteStore) === "1";
  const now = useNow();

  function goToLogin() {
    lockStore.set(null);
    clearCounterCart();
    router.replace("/counter/login");
  }

  const { orders, orderingEnabled, fresh, busy, alert, advance } =
    useCounterQueue({
      initial,
      onSignedOut: goToLogin,
    });

  async function signOut() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // The login page still asks for a PIN; the session ends in 12 h.
    }
    goToLogin();
  }

  const oldestId = orders.length >= 2 ? orders[0]!.id : null;

  return (
    <div className="flex h-dvh flex-col bg-bg">
      <header className="flex h-18 shrink-0 items-center gap-4 border-b border-line bg-surface px-6">
        <BrandWordmark />
        <h1 className="text-counter-title text-ink">
          {t("counter.kitchenTitle")}
        </h1>
        <p className="text-body text-ink-muted">
          {t("counter.kitchenUser", {
            name: user.name,
            role: t(roleLabel[user.role]),
          })}
        </p>
        <span className="flex-1" />
        {!orderingEnabled && <QrClosedBadge />}
        {user.role !== "barista" && (
          <Link
            href="/counter"
            className="focus-ring flex h-14 items-center gap-2 rounded-full border border-line bg-surface px-5 text-counter-label text-ink active:bg-accent-soft"
          >
            <ArrowLeft aria-hidden="true" size={22} />
            {t("counter.backToCounter")}
          </Link>
        )}
        <Button
          variant="secondary"
          size="counter"
          icon={
            muted ? (
              <VolumeX aria-hidden="true" />
            ) : (
              <Volume2 aria-hidden="true" />
            )
          }
          onClick={() => muteStore.set(muted ? null : "1")}
        >
          {t(muted ? "counter.soundOff" : "counter.soundOn")}
        </Button>
        <Button
          variant="ghost"
          size="counter"
          icon={<LogOut aria-hidden="true" />}
          onClick={() => void signOut()}
        >
          {t("counter.signOut")}
        </Button>
      </header>

      {alert && (
        <p
          role="alert"
          className="mx-6 mt-4 rounded-card bg-danger-soft px-4 py-3 text-counter-body text-danger"
        >
          {alert}
        </p>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-3 gap-6 px-6 pt-5">
        {columns.map(({ status, title }) => (
          <Column
            key={status}
            title={t(title)}
            orders={orders.filter((order) => order.status === status)}
            render={(order) => (
              <OrderCard
                queueNumber={order.queueNumber}
                status={order.status}
                ageMinutes={
                  now === null ? null : orderAgeMinutes(order.paidAt, now)
                }
                items={order.items}
                isNew={fresh.has(order.id)}
                oldest={order.id === oldestId}
                busy={busy.has(order.id)}
                onAdvance={() => void advance(order)}
              />
            )}
          />
        ))}
      </div>
    </div>
  );
}

function Column({
  title,
  orders,
  render,
}: {
  title: string;
  orders: CounterOrderData[];
  render: (order: CounterOrderData) => ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex min-h-0 flex-col gap-3">
      <h2 id={id} className="flex items-baseline gap-2 text-counter-title">
        <span className="text-ink">{title}</span>
        <span className="text-ink-muted tabular-nums">{orders.length}</span>
      </h2>
      {orders.length === 0 ? (
        <p className="py-6 text-counter-body text-ink-muted">
          {t("counter.kitchenEmpty")}
        </p>
      ) : (
        <ul className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 pb-6">
          {orders.map((order) => (
            <li key={order.id}>{render(order)}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
