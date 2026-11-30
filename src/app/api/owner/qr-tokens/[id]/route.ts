import { jsonData, readJson, routeWithParams } from "@/lib/http";
import { assertSameOrigin, sessionFromRequest } from "@/modules/auth/request";
import { requireRole } from "@/modules/auth/service";
import { qrCodePatch } from "@/modules/menu/schemas";
import { updateQrCode } from "@/modules/menu/service";

// O-16: rename a code or switch it off (a switched-off code shows C-08).
export const PATCH = routeWithParams<{ id: string }>(
  async (request, { params }) => {
    assertSameOrigin(request);
    const actor = requireRole(await sessionFromRequest(request), ["owner"]);
    const patch = await readJson(request, qrCodePatch);
    const { id } = await params;
    return jsonData(await updateQrCode(actor, id, patch));
  },
);
