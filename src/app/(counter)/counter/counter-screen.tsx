"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  BellRing,
  ChevronDown,
  ChefHat,
  Lock,
  PackagePlus,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { FigureText } from "@/components/figure-text";
import { OrderCard } from "@/components/order-card";
import { t, type MessageKey } from "@/i18n";
import { cn } from "@/lib/cn";
import {
  formatLockCountdown,
  orderAgeMinutes,
  queueCounts,
  type QueueStatus,
  waitingCount,
} from "@/lib/counter-queue";
import { initials } from "@/lib/initials";
import { useLocalStore } from "@/lib/local-store";
import { formatQueueNumber } from "@/lib/order-display";
import { formatTime } from "@/lib/time";
import { api, type CounterMenuData, type CounterMenuItemData } from "./api";
import { AvailabilityPanel } from "./availability-panel";
import { RestockPanel } from "./restock-panel";
import { type Charge, ChargeDialog, counterOrderKey } from "./charge-dialog";
import { clearCounterCart } from "./counter-cart";
import { CounterHeader, headerButton } from "./counter-header";
import { CustomizeDialog } from "./customize-dialog";
import { LockOverlay } from "./lock-overlay";
import { OrderDetail } from "./order-detail";
import { PosPanel, type PosPanelHandle } from "./pos-panel";
import {
  type CounterOrderData,
  muteStore,
  QUEUE_KEY,
  type CounterQueueData,
  useCounterQueue,
  useNow,
} from "./use-counter-queue";
import { lockStore, useIdleLock } from "./use-idle-lock";
import { QrClosedBadge } from "./qr-closed-badge";

export type { CounterOrderData, CounterQueueData } from "./use-counter-queue";

// S-02 Counter (Figma 14:4, 14:577; Design §6.2, Flow §5): the POS on the
// left (with S-03, S-04, S-05, S-07 and the S-08 sold-out panel) and the
// queue column (use-counter-queue.ts, shared with S-10). A new paid order
// chimes, gets an amber signal border for 5 s and a toast; tapping a card opens
// S-06.

type Filter = "all" | QueueStatus;
const filters: { value: Filter; label: MessageKey }[] = [
  { value: "all", label: "counter.filterAll" },
  { value: "paid", label: "counter.filterPaid" },
  { value: "preparing", label: "counter.filterPreparing" },
  { value: "ready", label: "counter.filterReady" },
];

const MENU_KEY = ["counter-menu"];
const HIGHLIGHT_MS = 5_000;

export function CounterScreen({
  user,
  initial,
  initialMenu,
  mockPay,
}: {
  user: {
    name: string;
    sessionId: string;
    canRestock: boolean;
    canVoid: boolean;
  };
  initial: CounterQueueData;
  initialMenu: CounterMenuData;
  mockPay: boolean;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const muted = useLocalStore(muteStore) === "1";
  const { locked, remainingMs, lock, unlock } = useIdleLock(user.sessionId);
  const now = useNow();

  const [filter, setFilter] = useState<Filter>("all");
  const [toast, setToast] = useState<CounterOrderData | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [customizing, setCustomizing] = useState<CounterMenuItemData | null>(
    null,
  );
  const [charge, setCharge] = useState<Charge | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [availabilityOpen, setAvailabilityOpen] = useState(false);
  const [restockOpen, setRestockOpen] = useState(false);
  const pos = useRef<PosPanelHandle>(null);

  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const id of pending) clearTimeout(id);
    };
  }, []);
  function later(run: () => void, ms: number) {
    const id = setTimeout(() => {
      timers.current.delete(id);
      run();
    }, ms);
    timers.current.add(id);
  }

  function goToLogin() {
    lockStore.set(null);
    clearCounterCart();
    router.replace("/counter/login");
  }

  const { orders, orderingEnabled, fresh, busy, alert, advance } =
    useCounterQueue({
      initial,
      onSignedOut: goToLogin,
      onArrived: (added) => {
        const last = added.at(-1)!;
        setToast(last);
        later(
          () =>
            setToast((current) => (current?.id === last.id ? null : current)),
          HIGHLIGHT_MS,
        );
      },
    });
  // Prices and availability: the server's on every fetch, never cached
  // across requests; S-08 and a sold-out refusal refetch at once.
  const { data: menu } = useQuery({
    queryKey: MENU_KEY,
    queryFn: async () => {
      const result = await api<CounterMenuData>("/api/counter/menu");
      if (result.ok) return result.data;
      if (result.status === 401) goToLogin();
      throw new Error(result.error.message);
    },
    initialData: initialMenu,
    refetchInterval: 30_000,
  });
  const refreshMenu = () =>
    queryClient.invalidateQueries({ queryKey: MENU_KEY });

  // The step button in S-06: the same optimistic move as on the card.
  async function advanceFromDetail(orderId: string) {
    const order = queryClient
      .getQueryData<CounterQueueData>(QUEUE_KEY)
      ?.orders.find((each) => each.id === orderId);
    if (order) await advance(order);
    await queryClient.invalidateQueries({ queryKey: counterOrderKey(orderId) });
  }

  function show(orderId: string) {
    setFilter("all");
    setToast(null);
    // After the filter change has rendered.
    requestAnimationFrame(() => {
      const target = document.getElementById(`order-${orderId}`);
      target?.scrollIntoView({ block: "center" });
      target?.focus({ preventScroll: true });
    });
  }

  async function switchUser() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // The login page still asks for a PIN; the session ends in 12 h.
    }
    goToLogin();
  }

  const counts = queueCounts(orders);
  const visible =
    filter === "all" ? orders : orders.filter((each) => each.status === filter);
  const oldestId = orders.length >= 2 ? orders[0]!.id : null;
  const newest = orders.findLast((each) => fresh.has(each.id));

  return (
    <>
      <div inert={locked} className="flex h-dvh flex-col bg-bg">
        <CounterHeader>
          <StaffMenu
            name={user.name}
            remainingMs={remainingMs}
            open={menuOpen}
            onOpenChange={setMenuOpen}
            onLock={() => {
              setMenuOpen(false);
              lock();
            }}
            onSwitchUser={() => void switchUser()}
            onKitchen={() => router.push("/counter/kitchen")}
          />
          <span className="flex-1" />
          {!orderingEnabled && <QrClosedBadge />}
          <button
            type="button"
            onClick={() => setAvailabilityOpen(true)}
            className={headerButton}
          >
            <Ban aria-hidden="true" size={22} />
            {t("counter.soldOutButton")}
          </button>
          {/* S-09: staff and the owner record deliveries (PRD §4). */}
          {user.canRestock && (
            <button
              type="button"
              onClick={() => setRestockOpen(true)}
              className={headerButton}
            >
              <PackagePlus aria-hidden="true" size={22} />
              {t("counter.restockButton")}
            </button>
          )}
          {/* Amber: a new order's own moment (Design §4.2). */}
          {newest ? (
            <button
              type="button"
              onClick={() => show(newest.id)}
              className="focus-ring flex h-14 shrink-0 cursor-pointer items-center gap-2 rounded-full bg-signal px-5 text-counter-label text-brand-dark"
            >
              <BellRing aria-hidden="true" size={22} />
              {t("counter.newOrderBadge")}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => muteStore.set(muted ? null : "1")}
              className={headerButton}
            >
              {muted ? (
                <VolumeX aria-hidden="true" size={22} />
              ) : (
                <Volume2 aria-hidden="true" size={22} />
              )}
              {t(muted ? "counter.soundOff" : "counter.soundOn")}
            </button>
          )}
        </CounterHeader>

        <div className="flex min-h-0 flex-1">
          <PosPanel
            ref={pos}
            menu={menu}
            onCustomize={setCustomizing}
            onCharge={setCharge}
            onMenuStale={() => void refreshMenu()}
            onSignedOut={goToLogin}
          />

          <aside
            aria-labelledby="queue-title"
            className="relative flex w-[40%] flex-col gap-4 border-l border-line bg-surface-sunken p-5"
          >
            <div className="flex items-baseline gap-3">
              <h2 id="queue-title" className="text-counter-title text-ink">
                {t("counter.queue")}
              </h2>
              <p className="text-body text-ink-muted">
                <FigureText
                  id="counter.queueMeta"
                  figure="n"
                  params={{ n: orders.length }}
                />
              </p>
            </div>
            <div
              role="group"
              aria-label={t("counter.filterLabel")}
              className="flex flex-wrap gap-2"
            >
              {filters.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                  className={cn(
                    "focus-ring flex h-14 cursor-pointer items-center gap-2 rounded-full border-[1.5px] px-4.5 text-counter-label transition-colors duration-100",
                    filter === value
                      ? "border-brand-dark bg-brand-dark text-on-brand"
                      : "border-line bg-surface text-ink",
                  )}
                >
                  {t(label)}
                  <span className="font-mono font-medium">
                    {value === "all" ? orders.length : counts[value]}
                  </span>
                </button>
              ))}
            </div>
            {alert && (
              <p
                role="alert"
                className="rounded-card bg-danger-soft px-4 py-3 text-counter-body text-danger"
              >
                {alert}
              </p>
            )}
            {visible.length === 0 ? (
              <p className="py-10 text-center text-counter-body text-ink-muted">
                {t(
                  orders.length === 0
                    ? "counter.emptyQueue"
                    : "counter.emptyFilter",
                )}
              </p>
            ) : (
              <ul className="-mx-1 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 pb-24">
                {visible.map((order) => (
                  <li
                    key={order.id}
                    id={`order-${order.id}`}
                    tabIndex={-1}
                    className="rounded-card outline-none"
                  >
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
                      onOpen={() => setDetailId(order.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
            {toast && (
              <div
                role="status"
                className="absolute inset-x-5 bottom-5 flex items-center gap-4 rounded-card bg-ink p-4 text-on-brand shadow-dialog"
              >
                <BellRing
                  aria-hidden="true"
                  size={24}
                  className="text-signal"
                />
                <div className="flex-1">
                  <p className="text-counter-label">
                    {t("counter.newOrderTitle", {
                      number: formatQueueNumber(toast.queueNumber),
                    })}
                  </p>
                  <p className="text-body">
                    <FigureText
                      id="counter.newOrderMeta"
                      figure="time"
                      params={{
                        n: toast.items.reduce(
                          (sum, item) => sum + item.quantity,
                          0,
                        ),
                        time: formatTime(new Date(toast.paidAt)),
                      }}
                    />
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => show(toast.id)}
                  className="focus-ring h-12 cursor-pointer rounded-card bg-signal px-4 text-counter-label text-ink"
                >
                  {t("counter.view")}
                </button>
              </div>
            )}
          </aside>
        </div>
      </div>
      {/* Dialogs wait under the lock: two modal layers fight over focus. */}
      {!locked && customizing && (
        <CustomizeDialog
          item={customizing}
          onClose={() => setCustomizing(null)}
          onAdd={(line) => {
            pos.current?.add(line);
            setCustomizing(null);
          }}
        />
      )}
      {!locked && charge && (
        <ChargeDialog
          key={charge.id}
          charge={charge}
          needsOwnerPin={menu.manualPaymentNeedsOwnerPin}
          mockPay={mockPay}
          onPaid={() => {
            clearCounterCart();
            void queryClient.invalidateQueries({ queryKey: QUEUE_KEY });
          }}
          onRetry={() => {
            setCharge(null);
            pos.current?.charge();
          }}
          onClose={() => setCharge(null)}
          onSignedOut={goToLogin}
        />
      )}
      {!locked && detailId && (
        <OrderDetail
          orderId={detailId}
          canVoid={user.canVoid}
          onAdvance={(order) => advanceFromDetail(order.id)}
          onVoided={() => {
            setDetailId(null);
            void queryClient.invalidateQueries({ queryKey: QUEUE_KEY });
          }}
          onClose={() => setDetailId(null)}
          onSignedOut={goToLogin}
        />
      )}
      {!locked && availabilityOpen && (
        <AvailabilityPanel
          menu={menu}
          onChanged={refreshMenu}
          onClose={() => setAvailabilityOpen(false)}
          onSignedOut={goToLogin}
        />
      )}
      {!locked && restockOpen && (
        <RestockPanel
          onSaved={refreshMenu}
          onClose={() => setRestockOpen(false)}
          onSignedOut={goToLogin}
        />
      )}
      {locked && (
        <LockOverlay
          name={user.name}
          waiting={waitingCount(orders)}
          muted={muted}
          onUnlock={unlock}
          onSwitchUser={() => void switchUser()}
        />
      )}
    </>
  );
}

function StaffMenu({
  name,
  remainingMs,
  open,
  onOpenChange,
  onLock,
  onSwitchUser,
  onKitchen,
}: {
  name: string;
  remainingMs: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLock: () => void;
  onSwitchUser: () => void;
  onKitchen: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const countdownId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onOpenChange(false);
    };
    const onPointer = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) {
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [open, onOpenChange]);

  const itemClass =
    "focus-ring flex h-14 w-full cursor-pointer items-center gap-3 px-4 text-left text-counter-body text-ink active:bg-select";
  return (
    <div ref={container} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        // Named by its content, "Menu staf: {name}" (WCAG 2.5.3 label in
        // name); the ticking countdown is a description, not the name.
        aria-describedby={remainingMs !== null ? countdownId : undefined}
        onClick={() => onOpenChange(!open)}
        className="focus-ring flex h-14 cursor-pointer items-center gap-3 rounded-full border-[1.5px] border-on-brand-muted/50 py-1 pr-4 pl-1 text-on-brand transition-colors duration-100 active:bg-brand"
      >
        <span
          aria-hidden="true"
          className="flex size-11 items-center justify-center rounded-full bg-brand text-counter-label text-on-brand"
        >
          {initials(name)}
        </span>
        <span className="flex flex-col items-start">
          <span className="text-counter-label">
            <span className="sr-only">{`${t("counter.staffMenu")}: `}</span>
            {name}
          </span>
          {remainingMs !== null && (
            <span
              id={countdownId}
              aria-hidden="true"
              className="text-caption text-on-brand-muted"
            >
              <FigureText
                id="counter.lockIn"
                figure="time"
                params={{ time: formatLockCountdown(remainingMs) }}
              />
            </span>
          )}
        </span>
        <ChevronDown
          aria-hidden="true"
          size={20}
          className="text-on-brand-muted"
        />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute top-full left-0 z-40 mt-2 w-64 overflow-hidden rounded-card border border-line bg-surface shadow-dialog"
        >
          <button
            type="button"
            role="menuitem"
            className={itemClass}
            onClick={onLock}
          >
            <Lock aria-hidden="true" size={22} />
            {t("counter.lockNow")}
          </button>
          <button
            type="button"
            role="menuitem"
            className={itemClass}
            onClick={onSwitchUser}
          >
            <Users aria-hidden="true" size={22} />
            {t("counter.switchUser")}
          </button>
          {/* S-10 on this tablet (P3-06), e.g. as a second screen. */}
          <button
            type="button"
            role="menuitem"
            className={itemClass}
            onClick={onKitchen}
          >
            <ChefHat aria-hidden="true" size={22} />
            {t("counter.kitchenView")}
          </button>
        </div>
      )}
    </div>
  );
}
