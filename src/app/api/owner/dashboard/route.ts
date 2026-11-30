import { AppError } from "@/lib/errors";
import { jsonData, route } from "@/lib/http";
import { sessionFromRequest } from "@/modules/auth/request";
import { dashboardQuery } from "@/modules/reports/schemas";
import { getDashboard } from "@/modules/reports/service";

// O-02 (P3-03, FR-OW-06): ?period=today|7d|30d (default today). Never cached.
export const GET = route(async (request) => {
  const parsed = dashboardQuery.safeParse({
    period: request.nextUrl.searchParams.get("period") ?? undefined,
  });
  if (!parsed.success) {
    throw new AppError("VALIDATION_FAILED", {
      details: { fields: ["period"] },
    });
  }
  const dashboard = await getDashboard(await sessionFromRequest(request), {
    period: parsed.data.period,
  });
  return jsonData(dashboard, { headers: { "Cache-Control": "no-store" } });
});
