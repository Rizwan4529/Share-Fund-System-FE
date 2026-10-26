import { z } from "zod";

const positiveNumber = (message: string) =>
  z
    .string()
    .min(1, message)
    .refine((value) => Number.isFinite(Number(value)) && Number(value) > 0, message);

/** One Funding Access plan as edited on the Pricing page (inputs are strings). */
export const fundingAccessPlanFormSchema = z.object({
  key: z
    .string()
    .trim()
    .min(1, "Key is required")
    .regex(
      /^[a-z0-9_]+$/,
      "Use lowercase letters, numbers and underscores only (for example funding_access_single)",
    ),
  label: z.string().trim().min(1, "Label is required"),
  price: positiveNumber("Price must be greater than 0"),
  programAllowance: z
    .string()
    .min(1, "Programs included is required")
    .refine(
      (value) => Number.isInteger(Number(value)) && Number(value) >= 1,
      "Programs included must be a whole number of at least 1",
    ),
  active: z.boolean(),
  reason: z.string().optional(),
});

export type FundingAccessPlanFormValues = z.infer<
  typeof fundingAccessPlanFormSchema
>;
