import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { QueryProvider } from "@/components/query-provider";
import { sessionFromCookies } from "@/modules/auth/server";
import { listCounterQueue } from "@/modules/orders/service";
import type { CounterOrderData } from "../use-counter-queue";
import { KitchenScreen } from "./kitchen-screen";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// S-10 Kitchen display (P3-06, FR-QF-06; Figma 16:3205): every Counter role
// may open it; a barista always lands here (the /counter page sends them).
export default function KitchenPage() {
  return (
    <Suspense fallback={<div className="h-dvh bg-bg" />}>
      <Kitchen />
    </Suspense>
  );
}

async function Kitchen() {
  const session = await sessionFromCookies();
  if (!session) redirect("/counter/login");
  // Same JSON shape as GET /api/counter/orders.
  const orders = JSON.parse(
    JSON.stringify(await listCounterQueue(session)),
  ) as CounterOrderData[];
  return (
    <QueryProvider>
      <KitchenScreen
        user={{ name: session.name, role: session.role }}
        initial={orders}
      />
    </QueryProvider>
  );
}
