import { z } from "zod";

import { DISCRETIONARY_RULES } from "@/lib/success-profile/labels";
import {
  DISCRETIONARY_RULE_LABELS,
  SUCCESS_PROFILE_FINANCIAL_FIELDS,
  SUCCESS_PROFILE_TYPES,
  type SuccessProfileFinancials,
  type SuccessProfileRecord,
  type UpdateSuccessProfileRequest,
} from "@/types/successProfile";

/** Number inputs hold strings; empty means "not answered yet". */
const amountField = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || (Number.isFinite(Number(value)) && Number(value) >= 0),
    "Enter an amount of 0 or more",
  );

const answerField = z.string().max(2000, "Keep this under 2000 characters");

export const successProfileFormSchema = z.object({
  profileType: z
    .union([z.enum(SUCCESS_PROFILE_TYPES), z.literal("")])
    // `.length` (not `!== ""`) so TS doesn't infer a type predicate and make
    // the schema's output type differ from the form's input type.
    .refine((value) => value.length > 0, "Select who this profile is for"),
  employmentSource: z.string().max(200, "Keep this under 200 characters"),
  financials: z.object({
    netMonthlyIncome: amountField,
    essentialExpenses: amountField,
    monthlyDebt: amountField,
    currentSavings: amountField,
    emergencySavings: amountField,
    existingCommitments: amountField,
    comfortableMonthlyAmount: amountField,
  }),
  discretionaryRule: z
    .object({
      label: z.union([z.enum(DISCRETIONARY_RULE_LABELS), z.literal("")]),
      customPercentage: z.string().trim(),
    })
    .superRefine((rule, ctx) => {
      if (rule.label !== "custom") return;
      const value = Number(rule.customPercentage);
      if (rule.customPercentage === "" || !(value >= 0 && value <= 100)) {
        ctx.addIssue({
          code: "custom",
          path: ["customPercentage"],
          message: "Enter a percentage between 0 and 100",
        });
      }
    }),
  planningAnswers: z.object({
    desiredResult: answerField,
    whatIsBlocking: answerField,
    wouldReducingExpenseHelp: z.string(),
    wouldIncreasingIncomeHelp: z.string(),
    willingToConsiderLongerTimeline: z.string(),
    goalPriorities: answerField,
  }),
  accuracyConfirmed: z
    .boolean()
    .refine(Boolean, "Please confirm your information is accurate"),
  estimatesAcknowledged: z
    .boolean()
    .refine(
      Boolean,
      "Please acknowledge that recommendations and timelines are estimates",
    ),
});

export type SuccessProfileFormValues = z.infer<typeof successProfileFormSchema>;

// "" means not answered (sent as null, which also clears an earlier answer);
// "0" is a real $0 answer and must survive the round trip.
const amountToInput = (value?: number | null) =>
  value == null ? "" : String(value);
const inputToAmount = (value: string) => (value === "" ? null : Number(value));

export function successProfileToFormValues(
  profile: SuccessProfileRecord | null | undefined,
): SuccessProfileFormValues {
  const financials = profile?.financials;
  const rule = profile?.discretionaryRule;
  const answers = profile?.planningAnswers;

  return {
    profileType: profile?.profileType ?? "",
    employmentSource: profile?.employmentSource ?? "",
    financials: {
      netMonthlyIncome: amountToInput(financials?.netMonthlyIncome),
      essentialExpenses: amountToInput(financials?.essentialExpenses),
      monthlyDebt: amountToInput(financials?.monthlyDebt),
      currentSavings: amountToInput(financials?.currentSavings),
      emergencySavings: amountToInput(financials?.emergencySavings),
      existingCommitments: amountToInput(financials?.existingCommitments),
      comfortableMonthlyAmount: amountToInput(
        financials?.comfortableMonthlyAmount,
      ),
    },
    discretionaryRule: {
      label: rule?.label ?? "",
      customPercentage:
        rule?.customPercentage == null ? "" : String(rule.customPercentage),
    },
    planningAnswers: {
      desiredResult: answers?.desiredResult ?? "",
      whatIsBlocking: answers?.whatIsBlocking ?? "",
      wouldReducingExpenseHelp: answers?.wouldReducingExpenseHelp ?? "",
      wouldIncreasingIncomeHelp: answers?.wouldIncreasingIncomeHelp ?? "",
      willingToConsiderLongerTimeline:
        answers?.willingToConsiderLongerTimeline ?? "",
      goalPriorities: answers?.goalPriorities ?? "",
    },
    accuracyConfirmed: profile?.accuracyConfirmed ?? false,
    estimatesAcknowledged: profile?.estimatesAcknowledged ?? false,
  };
}

/**
 * The parts still unanswered, mirroring the server's completion check, so
 * the review step can say what's left before the participant submits.
 */
export function missingProfileSections(
  values: SuccessProfileFormValues,
): string[] {
  const missing: string[] = [];
  if (!values.profileType) missing.push("Who this plan is for");
  const financials = SUCCESS_PROFILE_FINANCIAL_FIELDS.filter(
    (key) => values.financials[key].trim() !== "",
  ).length;
  if (financials < SUCCESS_PROFILE_FINANCIAL_FIELDS.length)
    missing.push(
      `Monthly finances (${financials} of ${SUCCESS_PROFILE_FINANCIAL_FIELDS.length} answered)`,
    );
  const rule = values.discretionaryRule;
  if (!rule.label || (rule.label === "custom" && rule.customPercentage === ""))
    missing.push("Discretionary spending rule");
  const answers = Object.values(values.planningAnswers).filter(
    (answer) => answer.trim() !== "",
  ).length;
  const total = Object.keys(values.planningAnswers).length;
  if (answers < total)
    missing.push(`Planning questions (${answers} of ${total} answered)`);
  return missing;
}

/** Maps the whole form to an API body; callers pick the sections they save. */
export function formValuesToSuccessProfileRequest(
  values: SuccessProfileFormValues,
): UpdateSuccessProfileRequest {
  const financials = Object.fromEntries(
    SUCCESS_PROFILE_FINANCIAL_FIELDS.map((key) => [
      key,
      inputToAmount(values.financials[key]),
    ]),
  ) as SuccessProfileFinancials;

  const { label, customPercentage } = values.discretionaryRule;
  const selectedPercentage =
    label === "custom"
      ? Number(customPercentage)
      : label
        ? DISCRETIONARY_RULES[label].percentage
        : undefined;

  return {
    profileType: values.profileType || undefined,
    employmentSource: values.employmentSource.trim(),
    financials,
    discretionaryRule: label
      ? {
          label,
          selectedPercentage,
          ...(label === "custom"
            ? { customPercentage: Number(customPercentage) }
            : {}),
        }
      : undefined,
    planningAnswers: {
      ...values.planningAnswers,
      desiredResult: values.planningAnswers.desiredResult.trim(),
      whatIsBlocking: values.planningAnswers.whatIsBlocking.trim(),
      goalPriorities: values.planningAnswers.goalPriorities.trim(),
    },
  };
}
