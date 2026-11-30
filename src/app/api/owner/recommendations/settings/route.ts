import { jsonData, readJson, route } from "@/lib/http";
import { assertSameOrigin, sessionFromRequest } from "@/modules/auth/request";
import { requireRole } from "@/modules/auth/service";
import { recoSettingsBody } from "@/modules/settings/schemas";
import { setSettings } from "@/modules/settings/service";

// O-11 "Pengaturan" (P3-04): any of the recommendation weights and
// thresholds; other keys are refused. Audited per changed key.
export const PUT = route(async (request) => {
  assertSameOrigin(request);
  const actor = requireRole(await sessionFromRequest(request), ["owner"]);
  const body = await readJson(request, recoSettingsBody);
  return jsonData(await setSettings(actor, body));
});
