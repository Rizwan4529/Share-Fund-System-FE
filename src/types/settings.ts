export const SETTING_DATA_TYPES = [
  "number",
  "percentage",
  "object",
  "array",
] as const;

export type SettingDataType = (typeof SETTING_DATA_TYPES)[number];

export type SettingCategory = {
  _id: string;
  slug: string;
  label: string;
  description?: string;
  order?: number;
  createdAt?: string;
  updatedAt?: string;
};

/** Who made a change: an id, or the user when the API populates it. */
export type SettingUserRef =
  | string
  | { _id: string; firstName?: string; lastName?: string; email?: string };

/** A replaced value: `value` is what was in place before the change. */
export type SettingVersionEntry = {
  value: unknown;
  updatedBy?: SettingUserRef;
  at?: string;
  reason?: string;
};

/** A future-dated change that becomes the value on its effective date. */
export type ScheduledSettingChange = {
  _id: string;
  value: unknown;
  effectiveDate: string;
  updatedBy?: SettingUserRef;
  at?: string;
  reason?: string;
};

export type Setting = {
  _id: string;
  key: string;
  category: string;
  value: unknown;
  dataType: SettingDataType;
  description?: string;
  versionHistory?: SettingVersionEntry[];
  scheduledChanges?: ScheduledSettingChange[];
  effectiveDate?: string;
  updatedBy?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type InsertSettingRequest = {
  key: string;
  category: string;
  value: unknown;
  dataType: SettingDataType;
  description?: string;
  effectiveDate?: string;
};

export type UpdateSettingRequest = {
  value: unknown;
  reason?: string;
  effectiveDate?: string;
};

export type CreateSettingCategoryRequest = {
  slug: string;
  label: string;
  description?: string;
  order?: number;
};

export type UpdateSettingCategoryRequest = Partial<CreateSettingCategoryRequest>;

/** One entry of the `pricing.fundingAccessPlans` setting. */
export type FundingAccessPlanConfig = {
  key: string;
  label: string;
  price: number;
  programAllowance: number;
  active?: boolean;
};
