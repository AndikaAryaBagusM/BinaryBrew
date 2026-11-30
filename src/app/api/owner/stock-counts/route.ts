import { jsonData, readJson, route } from "@/lib/http";
import { assertSameOrigin, sessionFromRequest } from "@/modules/auth/request";
import { requireRole } from "@/modules/auth/service";
import { stockCountBody } from "@/modules/inventory/schemas";
import {
  getStockCountSheet,
  recordStockCount,
} from "@/modules/inventory/service";

// O-08 stock count (P3-02, Schema §5.6). GET: the active ingredients with
// their system stock. POST: owner only, with the owner's own PIN (scope
// stock_adjustment); 409 STOCK_CHANGED when stock moved since the GET.
export const GET = route(async (request) => {
  const sheet = await getStockCountSheet(await sessionFromRequest(request));
  return jsonData(sheet, { headers: { "Cache-Control": "no-store" } });
});

export const POST = route(async (request) => {
  assertSameOrigin(request);
  const actor = requireRole(await sessionFromRequest(request), ["owner"]);
  const body = await readJson(request, stockCountBody);
  return jsonData(await recordStockCount(actor, body), { status: 201 });
});
