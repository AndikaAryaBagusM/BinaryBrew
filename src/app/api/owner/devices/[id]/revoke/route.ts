import { jsonData, routeWithParams } from "@/lib/http";
import { assertSameOrigin, sessionFromRequest } from "@/modules/auth/request";
import { requireRole, revokeDevice } from "@/modules/auth/service";

// O-13 "Cabut" (P3-05, FR-OW-05): PIN sign-in on the device is refused from
// now on and everyone signed in on it is signed out.
export const POST = routeWithParams<{ id: string }>(
  async (request, { params }) => {
    assertSameOrigin(request);
    const actor = requireRole(await sessionFromRequest(request), ["owner"]);
    const { id } = await params;
    return jsonData(await revokeDevice(actor, id));
  },
);
