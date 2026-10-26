import { z } from "zod";

import {
  SUCCESS_CENTER_CATEGORY_STATUSES,
  SUCCESS_CENTER_GOAL_NATURES,
  SUCCESS_CENTER_PROGRAM_STATUSES,
  SUCCESS_CENTER_PROGRAM_TYPES,
} from "../../types/successCenters";

const optionalNumberString = z
  .string()
  .optional()
  .refine((value) => {
    const trimmed = value?.trim() ?? "";
    if (!trimmed) return true;
    return Number.isFinite(Number(trimmed));
  }, "Must be a valid number");

/** Empty is allowed (falls back to settings); otherwise `test` must pass. */
const optionalRule = (test: (value: number) => boolean, message: string) =>
  optionalNumberString.refine((value) => {
    const trimmed = value?.trim() ?? "";
    return !trimmed || test(Number(trimmed));
  }, message);

const percentRule = (allowZero: boolean) =>
  optionalRule(
    (value) => value <= 100 && (allowZero ? value >= 0 : value > 0),
    allowZero ? "Enter a percentage from 0 to 100" : "Enter a percentage above 0, up to 100",
  );
const dayRule = optionalRule(
  (value) => Number.isInteger(value) && value >= 0,
  "Enter a whole number of days (0 or more)",
);
const asNumber = (value?: string) =>
  value?.trim() ? Number(value) : null;

export const successCenterCategoryFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  slug: z
    .string()
    .min(1, "Slug is required")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Use lowercase letters, numbers, and hyphens",
    ),
  description: z.string().optional(),
  programsIntroduction: z.string().optional(),
  order: z.string().optional(),
  image: z.string().optional(),
  icon: z.string().optional(),
  status: z.enum(SUCCESS_CENTER_CATEGORY_STATUSES),
});

export type SuccessCenterCategoryFormValues = z.infer<
  typeof successCenterCategoryFormSchema
>;

export const successCenterProgramFormSchema = z.object({
  categoryId: z.string().min(1, "Category is required"),
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  educationalContent: z.string().optional(),
  status: z.enum(SUCCESS_CENTER_PROGRAM_STATUSES),
  programType: z.enum(SUCCESS_CENTER_PROGRAM_TYPES),
  goalNature: z.enum(SUCCESS_CENTER_GOAL_NATURES),
  order: z.string().optional(),
  activationPercentageMin: percentRule(true),
  activationPercentageMax: percentRule(false),
  defaultActivationPercentage: percentRule(false),
  growthPeriodDays: dayRule,
  eligibilityOffsetDays: dayRule,
  fundingStartOffsetDays: dayRule,
  fundingRangeDays: dayRule,
  roundingIncrement: optionalRule((value) => value > 0, "Enter an amount above 0"),
  minGoalAmount: optionalRule((value) => value >= 0, "Enter an amount of 0 or more"),
  maxGoalAmount: optionalRule((value) => value > 0, "Enter an amount above 0"),
}).superRefine((values, ctx) => {
  const pairs = [
    ["activationPercentageMin", "activationPercentageMax", "Min activation % can't be above the max"],
    ["minGoalAmount", "maxGoalAmount", "Minimum goal can't be above the maximum"],
  ] as const;
  for (const [minField, maxField, message] of pairs) {
    const min = asNumber(values[minField]);
    const max = asNumber(values[maxField]);
    if (min != null && max != null && min > max)
      ctx.addIssue({ code: "custom", path: [minField], message });
  }
});

export type SuccessCenterProgramFormValues = z.infer<
  typeof successCenterProgramFormSchema
>;

export function slugFromName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function parseOptionalNumber(
  value?: string,
): number | null | undefined {
  const trimmed = value?.trim() ?? "";
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function numberToInput(value?: number | null): string {
  if (value == null) return "";
  return String(value);
}
