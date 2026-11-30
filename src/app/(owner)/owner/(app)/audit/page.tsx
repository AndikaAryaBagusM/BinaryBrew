import { Suspense } from "react";
import { auditLogQuery } from "@/modules/reports/schemas";
import { getAuditLogReport } from "@/modules/reports/service";
import { asJson, ownerSessionOrLogin } from "../../session";
import { type AuditData, AuditScreen } from "./audit-screen";

// O-15 Log audit (P3-05, FR-OW-07; Figma 28:2367). `?action=` preselects an
// action (the O-02 manual-payment notice links here); a bad value is ignored.
export default function OwnerAuditPage({
  searchParams,
}: PageProps<"/owner/audit">) {
  return (
    <Suspense fallback={null}>
      <Audit searchParams={searchParams} />
    </Suspense>
  );
}

async function Audit({
  searchParams,
}: {
  searchParams: PageProps<"/owner/audit">["searchParams"];
}) {
  const session = await ownerSessionOrLogin();
  const { action } = await searchParams;
  const parsed = auditLogQuery.safeParse({
    action: typeof action === "string" ? action : undefined,
  });
  const filter = parsed.success ? { action: parsed.data.action } : {};
  // Same JSON shape as GET /api/owner/audit-logs.
  const report = await getAuditLogReport(session, filter);
  return (
    <AuditScreen
      initial={asJson<AuditData>(report)}
      initialAction={filter.action ?? ""}
    />
  );
}
