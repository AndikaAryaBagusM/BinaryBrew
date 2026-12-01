import { DoorClosed } from "lucide-react";
import { t } from "@/i18n";

// S-02 and S-10 header (P3-07, E9): QR self-ordering is switched off, so no
// QR orders will arrive; the counter still takes orders. Sits on the indigo
// header (R-03).
export function QrClosedBadge() {
  return (
    <p
      role="status"
      className="flex h-10 shrink-0 items-center gap-2 px-1 text-counter-label text-on-brand-muted"
    >
      <DoorClosed aria-hidden="true" size={20} />
      {t("counter.qrClosed")}
    </p>
  );
}
