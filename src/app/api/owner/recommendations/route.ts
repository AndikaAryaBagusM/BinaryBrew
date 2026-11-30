import { AppError } from "@/lib/errors";
import { jsonData, route } from "@/lib/http";
import { sessionFromRequest } from "@/modules/auth/request";
import { recoReportQuery } from "@/modules/reports/schemas";
import { getRecommendationReport } from "@/modules/reports/service";

// O-11 (P3-04, FR-RC-08): ?period=7d|30d (default 7d). Never cached.
export const GET = route(async (request) => {
  const parsed = recoReportQuery.safeParse({
    period: request.nextUrl.searchParams.get("period") ?? undefined,
  });
  if (!parsed.success) {
    throw new AppError("VALIDATION_FAILED", {
      details: { fields: ["period"] },
    });
  }
  const report = await getRecommendationReport(
    await sessionFromRequest(request),
    { period: parsed.data.period },
  );
  return jsonData(report, { headers: { "Cache-Control": "no-store" } });
});
