import { z } from "zod";
import { type SettingKey, settingDefinitions } from "./definitions";

// O-14 basic (FR-OW-04, Phase 1): the settings the owner can change there.
// Not here: timezone (fixed), cash_enabled (no cash in v1, D11), and the
// recommendation weights and thresholds, which O-11 edits (P3-04).
export const ownerSettingKeys = [
  "shop_name",
  "business_day_cutoff",
  "ordering_enabled",
  "tax_rate_bps",
  "tax_inclusive",
  "service_charge_bps",
  "order_expiry_minutes",
  "manual_payment_requires_owner_pin",
  "ready_auto_complete_minutes",
  "order_retention_months",
  "low_margin_threshold_pct",
] as const satisfies readonly SettingKey[];
export type OwnerSettingKey = (typeof ownerSettingKeys)[number];

type OwnerSettingsShape = {
  [K in OwnerSettingKey]: z.ZodOptional<
    (typeof settingDefinitions)[K]["schema"]
  >;
};

// Any subset of those keys; unknown keys are refused.
export const ownerSettingsBody = z.strictObject(
  Object.fromEntries(
    ownerSettingKeys.map((key) => [
      key,
      settingDefinitions[key].schema.optional(),
    ]),
  ) as OwnerSettingsShape,
);

// O-11 "Pengaturan" (P3-04, FR-RC-08): weights read by every suggestion,
// thresholds read by the next Apriori run.
export const recoSettingKeys = [
  "reco_promote_weight",
  "reco_margin_weight",
  "reco_max_items",
  "reco_min_support",
  "reco_min_confidence",
  "reco_min_lift",
  "reco_min_orders",
] as const satisfies readonly SettingKey[];
export type RecoSettingKey = (typeof recoSettingKeys)[number];

type RecoSettingsShape = {
  [K in RecoSettingKey]: z.ZodOptional<
    (typeof settingDefinitions)[K]["schema"]
  >;
};

export const recoSettingsBody = z.strictObject(
  Object.fromEntries(
    recoSettingKeys.map((key) => [
      key,
      settingDefinitions[key].schema.optional(),
    ]),
  ) as RecoSettingsShape,
);
