import { formatCurrency } from "@/lib/app/greeting";
import type {
  FounderPlan,
  FounderPlanBmisLevel,
  FounderPlanName,
  FounderPlanPriorityLevel,
  FounderPlanProgramRef,
} from "@/types/founderPlans";

// Tier names only: the price is admin-set and shown from the plan itself.
export const FOUNDER_PLAN_NAME_LABELS: Record<FounderPlanName, string> = {
  essential_100: "Essential",
  expanded_500: "Expanded",
  premium_1000: "Premium",
};

export function founderPlanNameLabel(name: FounderPlanName): string {
  return FOUNDER_PLAN_NAME_LABELS[name] ?? name;
}

export function titleCase(value?: string): string {
  if (!value) return "—";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function founderPlanPriorityLabel(
  value?: FounderPlanPriorityLevel,
): string {
  return titleCase(value);
}

export function founderPlanBmisLabel(value?: FounderPlanBmisLevel): string {
  return titleCase(value);
}

export function programIds(
  value: Array<string | FounderPlanProgramRef> | undefined,
): string[] {
  if (!value) return [];
  return value.map((item) => (typeof item === "string" ? item : item._id));
}

export function programNames(
  value: Array<string | FounderPlanProgramRef> | undefined,
): string {
  if (!value?.length) return "—";
  return value
    .map((item) => (typeof item === "string" ? item : item.name))
    .join(", ");
}

export function includedProgramCount(plan: FounderPlan): number {
  return plan.includedSuccessCenters?.length ?? 0;
}

export function formatFundingCap(value?: number | null): string {
  if (value == null) return "—";
  return `$${value.toLocaleString()}`;
}

/** Same currency format the Funding Access plans use (e.g. "$1,000.00"). */
export function formatPlanPrice(value: number, currency = "USD"): string {
  return formatCurrency(value, currency);
}

/** "1 program", "6 programs". */
export function programCountLabel(count: number): string {
  return `${count} program${count === 1 ? "" : "s"}`;
}
