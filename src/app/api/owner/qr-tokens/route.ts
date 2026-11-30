import { jsonData, readJson, route } from "@/lib/http";
import { assertSameOrigin, sessionFromRequest } from "@/modules/auth/request";
import { requireRole } from "@/modules/auth/service";
import { qrCodeBody } from "@/modules/menu/schemas";
import { createQrCode, listQrCodes } from "@/modules/menu/service";

// O-16 Kode QR (P3-05, FR-OW-09): every table and entrance code with its URL
// and a preview path.
export const GET = route(async (request) => {
  const codes = await listQrCodes(await sessionFromRequest(request));
  return jsonData({ codes }, { headers: { "Cache-Control": "no-store" } });
});

// O-16 "Tambah kode QR".
export const POST = route(async (request) => {
  assertSameOrigin(request);
  const actor = requireRole(await sessionFromRequest(request), ["owner"]);
  const input = await readJson(request, qrCodeBody);
  return jsonData(await createQrCode(actor, input), { status: 201 });
});
