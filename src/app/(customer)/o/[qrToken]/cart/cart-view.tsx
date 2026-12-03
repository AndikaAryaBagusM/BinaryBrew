"use client";

import { ArrowLeft, ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/button";
import { FigureText } from "@/components/figure-text";
import { LogoBand } from "@/components/logo-band";
import { QuantityStepper } from "@/components/quantity-stepper";
import { Sheet } from "@/components/sheet";
import { t } from "@/i18n";
import {
  addToCart,
  reconcileCart,
  removeLine,
  setLineQuantity,
  toCartLines,
} from "@/lib/cart";
import { getClientSession, newClientToken } from "@/lib/client-session";
import { formatRupiah } from "@/lib/money";
import { rememberOrder } from "@/lib/recent-orders";
import {
  answerSuggestion,
  defaultLine,
  fetchSuggestions,
  type SuggestionData,
} from "@/lib/suggestions";
import { updateCart, useCartEntries } from "@/lib/use-cart";
import type { PublicMenu } from "@/modules/menu/service";
import { type CartLine, priceOrder } from "@/modules/orders/pricing";
import { CustomizeSheet } from "../customize-sheet";
import { MenuSkeleton } from "../menu-skeleton";
import { SuggestionSheet } from "./suggestion-sheet";

// localStorage, which every tab of this browser shares.
const localStore = {
  getItem: (key: string) => window.localStorage.getItem(key),
  setItem: (key: string, value: string) =>
    window.localStorage.setItem(key, value),
};

type Checkout =
  | { kind: "idle" | "sending" }
  | {
      kind: "suggesting";
      suggestions: SuggestionData[];
      added: ReadonlySet<number>;
    }
  | {
      kind: "soldOut" | "notEnough";
      items: { menuItemId: string; name: string }[];
    }
  | { kind: "priceChanged"; publicToken: string; total: number }
  | { kind: "error"; message: string };

// C-03 Cart (Design §7): lines with options, quantity and price, then the
// totals from the pricing service. Lines whose item sold out since they were
// added show "Habis", are left out of the total and block payment.
// "Bayar dengan QRIS" creates the order (FR-CO-06); the server's refusals and
// a changed total (Flow E6) are shown before any QR. Before that, C-04
// offers up to 2 suggestions once per visit (FR-CO-05, Flow §7); the order
// links the suggestion events of this checkout (FR-RC-04).
export function CartView({
  menu,
  qrToken,
}: {
  menu: PublicMenu;
  qrToken: string;
}) {
  const items = menu.categories.flatMap((category) => category.items);
  // Lines list only the choices that differ from the defaults.
  const defaults = new Set(
    items.flatMap((item) =>
      item.modifierGroups.flatMap((group) =>
        group.options.filter((o) => o.isDefault).map((o) => o.id),
      ),
    ),
  );
  const stored = useCartEntries();
  const { entries, soldOut } = reconcileCart(stored ?? [], items);
  const router = useRouter();
  const [checkout, setCheckout] = useState<Checkout>({ kind: "idle" });
  // The Idempotency-Key of the attempt in flight: kept until the server
  // answers, so a retry after a network error cannot create a second order.
  const attempt = useRef<string | null>(null);
  // C-04 shows at most once per visit; its events go with the order.
  const offered = useRef(false);
  const eventIds = useRef<number[]>([]);
  const answers = useRef<Promise<unknown>[]>([]);
  const [customizing, setCustomizing] = useState<SuggestionData | null>(null);

  // Forget lines whose item or options left the menu.
  useEffect(() => {
    if (stored && entries.length < stored.length) {
      const keep = new Set(entries.map((entry) => entry.lineId));
      updateCart((current) => current.filter((e) => keep.has(e.lineId)));
    }
  }, [entries, stored]);

  const menuHref = `/o/${qrToken}`;
  // The cart is only known after hydration.
  if (stored === undefined) return <MenuSkeleton />;
  if (entries.length === 0) {
    return (
      <div className="flex w-full flex-1 flex-col">
        <LogoBand />
        <main className="mx-auto flex w-full max-w-120 flex-1 flex-col items-center justify-center gap-4 px-4 py-12 text-center">
          <div className="flex size-16 items-center justify-center rounded-full bg-select text-price">
            <ShoppingBag aria-hidden="true" size={32} />
          </div>
          <h1 className="text-h1 text-ink">{t("cart.empty")}</h1>
          <Link
            href={menuHref}
            className="focus-ring inline-flex h-12 items-center rounded-card bg-brand px-5 text-label text-on-brand active:bg-brand-pressed"
          >
            {t("cart.backToMenu")}
          </Link>
        </main>
      </div>
    );
  }

  const lines = priceOrder(toCartLines(entries), items, menu.pricing).lines;
  const available = entries.filter((entry) => !soldOut.has(entry.lineId));
  const order =
    available.length > 0
      ? priceOrder(toCartLines(available), items, menu.pricing)
      : undefined;
  const { taxInclusive, taxRateBps } = menu.pricing;

  // "Bayar dengan QRIS": C-04 first, unless it was offered already or there
  // is nothing to suggest within 1.5 s.
  async function pay() {
    if (!order) return;
    setCheckout({ kind: "sending" });
    if (!offered.current) {
      offered.current = true;
      const suggestions = await fetchSuggestions(
        "/api/public/recommendations",
        {
          clientSession: getClientSession(localStore),
          itemIds: [...new Set(available.map((e) => e.menuItemId))],
        },
      );
      if (suggestions.length > 0) {
        eventIds.current.push(...suggestions.map((s) => s.eventId));
        setCheckout({ kind: "suggesting", suggestions, added: new Set() });
        return;
      }
    }
    await placeOrder();
  }

  function logAnswer(eventId: number, action: "accepted" | "rejected") {
    const logged = answerSuggestion(
      getClientSession(localStore),
      eventId,
      action,
    ).then((id) => {
      if (id !== null) eventIds.current.push(id);
    });
    answers.current.push(logged);
  }

  // "Tambah" on C-04: with the default options, or C-02 when a required
  // group has no default.
  function accept(suggestion: SuggestionData) {
    const item = items.find((i) => i.id === suggestion.menuItemId);
    if (!item) return;
    const line = defaultLine(item);
    if (line) addSuggested(suggestion, line);
    else setCustomizing(suggestion);
  }

  function addSuggested(suggestion: SuggestionData, line: CartLine) {
    let result = "added";
    updateCart((current) => {
      const next = addToCart(current, line);
      result = next.result;
      return next.entries;
    });
    if (result === "full") return;
    setCheckout((current) =>
      current.kind === "suggesting"
        ? {
            ...current,
            added: new Set(current.added).add(suggestion.eventId),
          }
        : current,
    );
    logAnswer(suggestion.eventId, "accepted");
  }

  // "Lanjut bayar" or closing C-04: the rest is rejected, then the order.
  async function continueToPay(
    state: Extract<Checkout, { kind: "suggesting" }>,
  ) {
    setCheckout({ kind: "sending" });
    for (const suggestion of state.suggestions) {
      if (!state.added.has(suggestion.eventId)) {
        logAnswer(suggestion.eventId, "rejected");
      }
    }
    await Promise.all(answers.current);
    answers.current = [];
    await placeOrder();
  }

  async function placeOrder() {
    if (!order) return;
    attempt.current ??= newClientToken();
    let response: Response;
    try {
      response = await fetch("/api/public/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": attempt.current,
        },
        body: JSON.stringify({
          qrToken,
          clientSession: getClientSession(localStore),
          items: toCartLines(entries),
          ...(eventIds.current.length > 0
            ? { recommendationEventIds: eventIds.current.slice(0, 20) }
            : {}),
        }),
      });
    } catch {
      setCheckout({ kind: "error", message: t("error.generic") });
      return;
    }
    const body = await response.json().catch(() => null);
    // A server error may still have created the order: keep the key.
    if (response.status < 500) attempt.current = null;

    if (response.ok) {
      const { publicToken, total } = body.data as {
        publicToken: string;
        total: number;
      };
      rememberOrder(localStore, publicToken, new Date());
      if (total !== order.total) {
        setCheckout({ kind: "priceChanged", publicToken, total });
      } else {
        router.push(`/s/${publicToken}`);
      }
      return;
    }
    const error = body?.error;
    // Switched off since the page loaded (E9, P3-07): the server render
    // shows C-08 instead of the cart; the cart stays in the browser.
    if (error?.code === "ORDERING_CLOSED") {
      setCheckout({ kind: "idle" });
      router.refresh();
      return;
    }
    if (error?.code === "ITEM_SOLD_OUT") {
      setCheckout({ kind: "soldOut", items: error.details.items });
      return;
    }
    // Still on the menu, just not this many (FR-IV-04): the lines stay.
    if (error?.code === "NOT_ENOUGH_STOCK") {
      setCheckout({ kind: "notEnough", items: error.details.items });
      return;
    }
    setCheckout({
      kind: "error",
      message: error?.message ?? t("error.generic"),
    });
  }

  // Back to the cart with the current menu (prices, availability).
  function closeDialog() {
    setCheckout({ kind: "idle" });
    router.refresh();
  }

  function removeSoldOut(ids: Set<string>) {
    updateCart((current) => current.filter((e) => !ids.has(e.menuItemId)));
    closeDialog();
  }

  return (
    <div className="mx-auto flex w-full max-w-120 flex-1 flex-col">
      {/* Compact indigo band (Design §6.1), sticky while the lines scroll. */}
      <header className="motif sticky top-0 z-10 flex items-center gap-1 bg-brand-dark px-2 py-2 text-on-brand">
        <Link
          href={menuHref}
          aria-label={t("menu.title")}
          className="focus-ring flex size-11 items-center justify-center rounded-full active:bg-brand"
        >
          <ArrowLeft aria-hidden="true" size={22} />
        </Link>
        <h1 className="text-h1">{t("cart.title")}</h1>
      </header>

      <main className="flex flex-col gap-4 px-4 pt-4 pb-32">
        <ul className="flex flex-col gap-3">
          {entries.map((entry, index) => {
            const line = lines[index]!;
            const choices = line.modifiers
              .filter((m) => !defaults.has(m.optionId))
              .map((m) => m.optionName)
              .join(", ");
            const isSoldOut = soldOut.has(entry.lineId);
            return (
              <li
                key={entry.lineId}
                className="flex flex-col gap-3 rounded-card bg-surface p-3 shadow-card"
              >
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-label text-ink">{line.name}</h2>
                    {choices && (
                      <p className="text-caption text-ink-muted">{choices}</p>
                    )}
                    {isSoldOut && (
                      <span className="mt-1 inline-block rounded-control border border-border-strong px-2 py-0.5 font-mono text-caption font-medium tracking-[0.12em] text-ink-muted uppercase">
                        {t("menu.soldOut")}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label={t("cart.remove", { name: line.name })}
                    onClick={() =>
                      updateCart((current) => removeLine(current, entry.lineId))
                    }
                    className="focus-ring flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-muted active:bg-surface-sunken"
                  >
                    <Trash2 aria-hidden="true" size={20} />
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <QuantityStepper
                    value={entry.quantity}
                    onChange={(quantity) =>
                      updateCart((current) =>
                        setLineQuantity(current, entry.lineId, quantity),
                      )
                    }
                  />
                  <span
                    className={
                      isSoldOut
                        ? "ml-auto font-mono text-label font-medium text-ink-muted line-through"
                        : "ml-auto font-mono text-label font-medium text-price"
                    }
                  >
                    {formatRupiah(line.lineTotal)}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>

        <dl className="flex flex-col gap-1 rounded-card bg-surface p-3 text-body">
          {order && order.serviceCharge > 0 && (
            <>
              <div className="flex justify-between">
                <dt className="text-ink-muted">{t("cart.subtotal")}</dt>
                <dd className="font-mono text-ink">
                  {formatRupiah(order.subtotal)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-muted">{t("cart.serviceCharge")}</dt>
                <dd className="font-mono text-ink">
                  {formatRupiah(order.serviceCharge)}
                </dd>
              </div>
            </>
          )}
          {order && !taxInclusive && order.taxAmount > 0 && (
            <div className="flex justify-between">
              <dt className="text-ink-muted">{t("cart.tax")}</dt>
              <dd className="font-mono text-ink">
                {formatRupiah(order.taxAmount)}
              </dd>
            </div>
          )}
          <div className="flex justify-between pt-1">
            <dt className="text-label text-ink">{t("cart.total")}</dt>
            <dd
              data-testid="cart-total"
              className="font-mono text-label font-medium text-ink"
            >
              {formatRupiah(order?.total ?? 0)}
            </dd>
          </div>
        </dl>
        {taxInclusive && taxRateBps > 0 && (
          <p className="text-caption text-ink-muted">{t("cart.taxIncluded")}</p>
        )}
        {soldOut.size > 0 && (
          <p role="status" className="text-body font-semibold text-danger">
            {t("cart.soldOutNote")}
          </p>
        )}
        {checkout.kind === "error" && (
          <p role="alert" className="text-body font-semibold text-danger">
            {checkout.message}
          </p>
        )}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-120 rounded-t-sheet bg-surface px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-sheet">
        <Button
          className="w-full"
          disabled={!order || soldOut.size > 0}
          loading={checkout.kind === "sending"}
          onClick={pay}
        >
          {t("cart.payQris")}
        </Button>
      </div>

      {checkout.kind === "suggesting" && (
        <SuggestionSheet
          suggestions={checkout.suggestions}
          added={checkout.added}
          total={order?.total ?? 0}
          onAdd={accept}
          onContinue={() => void continueToPay(checkout)}
        />
      )}
      {customizing && (
        <CustomizeSheet
          key={customizing.eventId}
          item={items.find((i) => i.id === customizing.menuItemId)!}
          onOpenChange={(open) => {
            if (!open) setCustomizing(null);
          }}
          onAdd={(line) => {
            addSuggested(customizing, line);
            setCustomizing(null);
          }}
        />
      )}
      {checkout.kind === "soldOut" && (
        <Sheet
          title={t("error.itemSoldOut")}
          open
          onOpenChange={(open) => !open && closeDialog()}
          actions={
            <Button
              onClick={() =>
                removeSoldOut(
                  new Set(checkout.items.map((item) => item.menuItemId)),
                )
              }
            >
              {t("checkout.updateCart")}
            </Button>
          }
        >
          <p className="text-body text-ink-muted">
            {t("checkout.soldOutText")}
          </p>
          <ul className="mt-2 list-disc pl-5 text-body text-ink">
            {checkout.items.map((item) => (
              <li key={item.menuItemId}>{item.name}</li>
            ))}
          </ul>
        </Sheet>
      )}
      {checkout.kind === "notEnough" && (
        <Sheet
          title={t("checkout.notEnoughTitle")}
          open
          onOpenChange={(open) => !open && closeDialog()}
          actions={
            <Button onClick={closeDialog}>
              {t("checkout.changeQuantity")}
            </Button>
          }
        >
          <p className="text-body text-ink-muted">
            {t("checkout.notEnoughText")}
          </p>
          <ul className="mt-2 list-disc pl-5 text-body text-ink">
            {checkout.items.map((item) => (
              <li key={item.menuItemId}>{item.name}</li>
            ))}
          </ul>
        </Sheet>
      )}
      {checkout.kind === "priceChanged" && (
        <Sheet
          title={t("error.priceChanged")}
          open
          onOpenChange={(open) => !open && closeDialog()}
          actions={
            <Button onClick={() => router.push(`/s/${checkout.publicToken}`)}>
              {t("common.continue")}
            </Button>
          }
        >
          <p className="text-body text-ink">
            <FigureText
              id="checkout.priceChangedText"
              figure="total"
              params={{ total: formatRupiah(checkout.total) }}
            />
          </p>
        </Sheet>
      )}
    </div>
  );
}
