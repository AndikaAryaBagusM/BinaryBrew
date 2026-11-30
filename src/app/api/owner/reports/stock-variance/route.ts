import { jsonData, route } from "@/lib/http";
import { sessionFromRequest } from "@/modules/auth/request";
import { getStockVariance } from "@/modules/inventory/service";

// O-10 stock variance (P3-02, FR-IV-08): the latest counts side by side.
export const GET = route(async (request) => {
  const report = await getStockVariance(await sessionFromRequest(request));
  return jsonData(report, { headers: { "Cache-Control": "no-store" } });
});
