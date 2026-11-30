import { AppError } from "@/lib/errors";
import { jsonData, route } from "@/lib/http";
import { sessionFromRequest } from "@/modules/auth/request";
import { auditLogQuery } from "@/modules/reports/schemas";
import { getAuditLogReport } from "@/modules/reports/service";

// O-15 Log audit (P3-05, FR-OW-07): read only; audit_logs is append-only.
export const GET = route(async (request) => {
  const params = request.nextUrl.searchParams;
  const parsed = auditLogQuery.safeParse(
    Object.fromEntries(
      ["date", "actor", "action", "before"].flatMap((key) => {
        const value = params.get(key);
        return value === null || value === "" ? [] : [[key, value]];
      }),
    ),
  );
  if (!parsed.success) {
    throw new AppError("VALIDATION_FAILED", {
      details: { fields: parsed.error.issues.map((i) => i.path.join(".")) },
    });
  }
  const report = await getAuditLogReport(
    await sessionFromRequest(request),
    parsed.data,
  );
  return jsonData(report, { headers: { "Cache-Control": "no-store" } });
});
