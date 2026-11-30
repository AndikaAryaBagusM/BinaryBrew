import { Suspense } from "react";
import { getStockCountSheet } from "@/modules/inventory/service";
import { asJson, ownerSessionOrLogin } from "../../session";
import {
  type StockCountSheetData,
  StockCountScreen,
} from "./stock-count-screen";

// O-08 Stock count (FR-IV-07, Schema §5.6, Figma 20:1304).
export default function OwnerStockCountPage() {
  return (
    <Suspense fallback={null}>
      <StockCount />
    </Suspense>
  );
}

async function StockCount() {
  const session = await ownerSessionOrLogin();
  // Same JSON shape as GET /api/owner/stock-counts.
  const data = asJson<StockCountSheetData>(await getStockCountSheet(session));
  return <StockCountScreen initial={data} />;
}
