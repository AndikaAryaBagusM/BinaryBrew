import { Suspense } from "react";
import { getStockVariance } from "@/modules/inventory/service";
import { asJson, ownerSessionOrLogin } from "../../../session";
import { type StockVarianceData, VarianceScreen } from "./variance-screen";

// O-10 Stock variance report (FR-IV-08, Figma 20:2085).
export default function OwnerVariancePage() {
  return (
    <Suspense fallback={null}>
      <Variance />
    </Suspense>
  );
}

async function Variance() {
  const session = await ownerSessionOrLogin();
  // Same JSON shape as GET /api/owner/reports/stock-variance.
  const data = asJson<StockVarianceData>(await getStockVariance(session));
  return <VarianceScreen initial={data} />;
}
