import { jsonData, readJson, routeWithParams } from "@/lib/http";
import { assertSameOrigin, sessionFromRequest } from "@/modules/auth/request";
import { userActiveBody } from "@/modules/auth/schemas";
import { requireRole, setUserActive } from "@/modules/auth/service";

// O-13 "Nonaktifkan" / "Aktifkan" (P3-05, FR-OW-05): staff and barista only;
// deactivating ends the user's sessions.
export const PATCH = routeWithParams<{ id: string }>(
  async (request, { params }) => {
    assertSameOrigin(request);
    const actor = requireRole(await sessionFromRequest(request), ["owner"]);
    const { isActive } = await readJson(request, userActiveBody);
    const { id } = await params;
    return jsonData(await setUserActive(actor, { userId: id, isActive }));
  },
);
