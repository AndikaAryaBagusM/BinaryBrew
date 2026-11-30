import { z } from "zod";
import { dashboardPeriods, recoPeriods } from "./dashboard";
import { auditActions } from "@/modules/audit/service";

// O-09 ?month=YYYY-MM; absent means the current month.
export const hppQuery = z.object({
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional(),
});

// O-02 "Periode" (P3-03).
export const dashboardQuery = z.strictObject({
  period: z.enum(dashboardPeriods).default("today"),
});

// O-11 "Performa" (P3-04).
export const recoReportQuery = z.strictObject({
  period: z.enum(recoPeriods).default("7d"),
});

// O-15 Log audit (P3-05): a business day (default today), an actor (a user
// id, or "system"), an action, and the last entry already shown.
export const auditLogQuery = z.strictObject({
  date: z.iso.date().optional(),
  actor: z.union([z.uuid(), z.literal("system")]).optional(),
  action: z.enum(auditActions).optional(),
  before: z
    .string()
    .regex(/^[1-9]\d{0,14}$/)
    .transform(Number)
    .optional(),
});
