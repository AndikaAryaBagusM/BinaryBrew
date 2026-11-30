ALTER TABLE "association_rule_runs" ADD COLUMN "seeded_count" integer;--> statement-breakpoint
-- Earlier runs recorded the count only in their note: "1998 baskets (1998 seeded), 8 rules".
UPDATE "association_rule_runs"
SET "seeded_count" = (substring("note" from '\((\d+) seeded\)'))::integer
WHERE "note" ~ '\(\d+ seeded\)';
