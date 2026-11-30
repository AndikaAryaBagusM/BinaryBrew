import { z } from "zod";
import { dashboardPeriods } from "./dashboard";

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
