"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { t } from "@/i18n";
import { playChime } from "@/lib/chime";
import { nextStatus, type QueueStatus } from "@/lib/counter-queue";
import { createLocalStore } from "@/lib/local-store";
import { useEventStream } from "@/lib/use-event-stream";

// The live queue shared by S-02 (queue column) and S-10 (kitchen display):
// GET /api/counter/orders over SSE with a 10 s poll as the safety net. A new
// paid order chimes and is "fresh" for 5 s; a status button moves an order
// one step at once and rolls back if the server says no.

// GET /api/counter/orders, as JSON.
export type CounterOrderData = {
  id: string;
  queueNumber: number;
  status: QueueStatus;
  channel: "self_order" | "counter";
  paidAt: string;
  preparingAt: string | null;
  readyAt: string | null;
  items: { name: string; quantity: number; options: string[] }[];
};

// The whole response: the queue and the self-ordering switch (P3-07).
export type CounterQueueData = {
  orders: CounterOrderData[];
  orderingEnabled: boolean;
};

export const QUEUE_KEY = ["counter-queue"];
const HIGHLIGHT_MS = 5_000;
const ALERT_MS = 4_000;

export const muteStore = createLocalStore("bb.counterMuted");

// Wall clock for the order ages; null on the server and before mounting, so
// hydration never sees a different minute.
let clockNow = 0;
const subscribeClock = (onTick: () => void) => {
  const tick = () => {
    clockNow = Date.now();
    onTick();
  };
  tick();
  const id = setInterval(tick, 15_000);
  return () => clearInterval(id);
};
export function useNow(): number | null {
  return useSyncExternalStore(
    subscribeClock,
    () => clockNow || null,
    () => null,
  );
}

class SignedOut extends Error {}

async function fetchQueue(): Promise<CounterQueueData> {
  const response = await fetch("/api/counter/orders", { cache: "no-store" });
  if (response.status === 401) throw new SignedOut();
  if (!response.ok) throw new Error(`queue: ${response.status}`);
  return (await response.json()).data;
}

export function useCounterQueue({
  initial,
  onSignedOut,
  onArrived,
}: {
  initial: CounterQueueData;
  onSignedOut: () => void;
  // The new orders of one fetch, oldest first (S-02 shows a toast).
  onArrived?: (orders: CounterOrderData[]) => void;
}) {
  const queryClient = useQueryClient();
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [alert, setAlert] = useState<string | null>(null);

  // The latest callbacks, for the query function and timers.
  const callbacks = useRef({ onSignedOut, onArrived });
  useEffect(() => {
    callbacks.current = { onSignedOut, onArrived };
  });

  // Orders already on screen; anything else in a fetch is an arrival.
  const seen = useRef(new Set(initial.orders.map((order) => order.id)));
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

  function arrived(orders: CounterOrderData[]) {
    const ids = new Set(orders.map((order) => order.id));
    setFresh((current) => new Set([...current, ...ids]));
    later(() => {
      setFresh((current) => {
        const next = new Set(current);
        for (const id of ids) next.delete(id);
        return next;
      });
    }, HIGHLIGHT_MS);
    callbacks.current.onArrived?.(orders);
    // Also while locked (E11). Browsers allow sound after the first touch.
    if (muteStore.get() !== "1" && navigator.userActivation?.hasBeenActive) {
      playChime();
    }
  }

  const { data } = useQuery({
    queryKey: QUEUE_KEY,
    queryFn: async () => {
      let queue: CounterQueueData;
      try {
        queue = await fetchQueue();
      } catch (error) {
        if (error instanceof SignedOut) callbacks.current.onSignedOut();
        throw error;
      }
      const added = queue.orders.filter((order) => !seen.current.has(order.id));
      for (const order of queue.orders) seen.current.add(order.id);
      if (added.length > 0) arrived(added);
      return queue;
    },
    initialData: initial,
    refetchInterval: 10_000,
  });

  useEventStream("/api/stream/counter", ["order", "sync"], () => {
    void queryClient.invalidateQueries({ queryKey: QUEUE_KEY });
    void queryClient.invalidateQueries({ queryKey: ["counter-order"] });
  });

  function showAlert(message: string) {
    setAlert(message);
    later(
      () => setAlert((current) => (current === message ? null : current)),
      ALERT_MS,
    );
  }

  async function advance(order: CounterOrderData) {
    const step = nextStatus(order.status);
    setBusy((current) => new Set(current).add(order.id));
    await queryClient.cancelQueries({ queryKey: QUEUE_KEY });
    const previous = queryClient.getQueryData<CounterQueueData>(QUEUE_KEY);
    queryClient.setQueryData<CounterQueueData>(
      QUEUE_KEY,
      (current) =>
        current && {
          ...current,
          orders:
            step.status === "completed"
              ? current.orders.filter((each) => each.id !== order.id)
              : current.orders.map((each) =>
                  each.id === order.id
                    ? { ...each, status: step.status }
                    : each,
                ),
        },
    );
    try {
      const response = await fetch(`/api/counter/orders/${order.id}/status`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: step.status }),
      });
      if (response.status === 401) {
        callbacks.current.onSignedOut();
        return;
      }
      if (!response.ok) {
        const error = (await response.json().catch(() => null))?.error;
        queryClient.setQueryData(QUEUE_KEY, previous);
        showAlert(error?.message ?? t("error.generic"));
      }
    } catch {
      queryClient.setQueryData(QUEUE_KEY, previous);
      showAlert(t("error.generic"));
    } finally {
      setBusy((current) => {
        const next = new Set(current);
        next.delete(order.id);
        return next;
      });
      void queryClient.invalidateQueries({ queryKey: QUEUE_KEY });
    }
  }

  return {
    orders: data.orders,
    orderingEnabled: data.orderingEnabled,
    fresh,
    busy,
    alert,
    advance,
  };
}
