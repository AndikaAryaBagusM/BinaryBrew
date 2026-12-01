import { DoorClosed } from "lucide-react";
import { t } from "@/i18n";

// S-02 and S-10 header (P3-07, E9): QR self-ordering is switched off, so no
// QR orders will arrive; the counter still takes orders.
export function QrClosedBadge() {
  return (
    <p
      role="status"
      className="flex h-10 items-center gap-2 rounded-full bg-surface-sunken px-4 text-counter-label text-ink-muted"
    >
      <DoorClosed aria-hidden="true" size={20} />
      {t("counter.qrClosed")}
    </p>
  );
}
