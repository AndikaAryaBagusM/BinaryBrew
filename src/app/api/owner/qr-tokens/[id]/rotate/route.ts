import { jsonData, routeWithParams } from "@/lib/http";
import { assertSameOrigin, sessionFromRequest } from "@/modules/auth/request";
import { requireRole } from "@/modules/auth/service";
import { rotateQrToken } from "@/modules/menu/service";

// O-16 "Ganti token" (FR-OW-09): the old printed code stops working at once.
export const POST = routeWithParams<{ id: string }>(
  async (request, { params }) => {
    assertSameOrigin(request);
    const actor = requireRole(await sessionFromRequest(request), ["owner"]);
    const { id } = await params;
    return jsonData(await rotateQrToken(actor, id));
  },
);
