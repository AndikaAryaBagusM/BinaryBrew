import { Suspense } from "react";
import { getLowStock } from "@/modules/inventory/service";
import { getDashboard } from "@/modules/reports/service";
import { asJson, ownerSessionOrLogin } from "../../session";
import type { LowStockData } from "../owner-queries";
import { type DashboardData, DashboardScreen } from "./dashboard-screen";

// O-02 Dasbor (FR-OW-06, Figma 18:124 and 18:502 phone): today's numbers,
// orders per hour, low stock (P2-07) and recommendation acceptance. The
// owner's home since P3-03.
export default function OwnerDashboardPage() {
  return (
    <Suspense fallback={null}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const session = await ownerSessionOrLogin();
  // Same JSON shapes as GET /api/owner/dashboard and /api/owner/low-stock.
  const [dashboard, lowStock] = await Promise.all([
    getDashboard(session, { period: "today" }),
    getLowStock(session),
  ]);
  return (
    <DashboardScreen
      initial={asJson<DashboardData>(dashboard)}
      lowStock={asJson<LowStockData>({ items: lowStock })}
    />
  );
}
