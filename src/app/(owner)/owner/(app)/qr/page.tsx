import { Suspense } from "react";
import { listQrCodes } from "@/modules/menu/service";
import { asJson, ownerSessionOrLogin } from "../../session";
import { type QrCodeData, QrScreen } from "./qr-screen";

// O-16 Kode QR (P3-05, FR-OW-09; Figma 28:2758, rotate confirm 28:3104).
export default function OwnerQrPage() {
  return (
    <Suspense fallback={null}>
      <QrCodes />
    </Suspense>
  );
}

async function QrCodes() {
  const session = await ownerSessionOrLogin();
  // Same JSON shape as GET /api/owner/qr-tokens.
  const codes = await listQrCodes(session);
  return <QrScreen initial={asJson<QrCodeData[]>(codes)} />;
}
