import { jsonData, route } from "@/lib/http";
import { assertSameOrigin, sessionFromRequest } from "@/modules/auth/request";
import { recalculateRules } from "@/modules/recommendations/service";

// O-11 "Hitung ulang sekarang" (P3-04, FR-RC-09): runs the Apriori job and
// answers with its outcome (succeeded, skipped_insufficient_data, failed,
// already_running).
export const POST = route(async (request) => {
  assertSameOrigin(request);
  const result = await recalculateRules(await sessionFromRequest(request));
  return jsonData(result);
});
