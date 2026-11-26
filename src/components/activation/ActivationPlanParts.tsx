import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Info, RefreshCw, Sprout } from "lucide-react";

import { GoldButton } from "@/components/common/GoldButton";
import { ButtonSpinner } from "@/components/common/LoadingStates";
import { Typography } from "@/components/common/Typography";
import { AppSurfaceCard, InfoCallout, StatusChip } from "@/components/member/app";
import {
  AFFORDABILITY_MESSAGES,
  PHASE1_PROJECTION_NOTICE,
  PROJECTION_BASIS_LABELS,
  PROJECTION_FALLBACK_NOTICE,
  PROJECTION_UNAVAILABLE,
  formatProjectionDate,
  optionTitle,
} from "@/lib/activation/labels";
import { formatCurrency } from "@/lib/app/greeting";
import { cn } from "@/lib/utils";
import type {
  ActivationOption,
  AffordabilityStatus,
  OptionProjection,
  PlanChoice,
  PlanProjection,
} from "@/types/activation";

// Display only: every figure below comes straight from the API response.

/** Phase 1 notice plus what the figures are; kept short on purpose. */
export function ProjectionNotice({ projection }: { projection?: PlanProjection }) {
  return (
    <InfoCallout>
      <Typography as="span" variant="body-sm" className="block font-semibold text-ink-heading">
        {PHASE1_PROJECTION_NOTICE}
      </Typography>
      <Typography as="span" variant="body-sm" className="mt-1 block">
        {projection?.notice ?? PROJECTION_FALLBACK_NOTICE}
      </Typography>
    </InfoCallout>
  );
}

/** Section heading; numbered only where the page is a real sequence. */
export function StepHeading({
  step,
  title,
  hint,
}: {
  step?: number;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex items-start gap-3">
      {step != null ? (
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink-heading font-display text-sm font-bold text-white">
          {step}
        </span>
      ) : null}
      <div>
        <Typography as="h2" variant="h6" className="font-display text-[17px] font-bold text-ink-heading">
          {title}
        </Typography>
        {hint ? (
          <Typography variant="body-sm" className="mt-0.5 text-muted-soft">
            {hint}
          </Typography>
        ) : null}
      </div>
    </div>
  );
}

const STATUS_STYLES = {
  success: { icon: CheckCircle2, iconClass: "text-success" },
  info: { icon: Info, iconClass: "text-info" },
  gold: { icon: Sprout, iconClass: "text-gold-deep" },
} as const;

const optionDetail = (option: ActivationOption | null, currency?: string) => {
  if (!option) return "One payment";
  const count = `${option.months} ${option.months === 1 ? "payment" : "payments"}`;
  return option.finalPayment != null && option.finalPayment !== option.scheduledPayment
    ? `${count}, the last one ${formatCurrency(option.finalPayment, currency)}`
    : count;
};

/**
 * The page's one headline: the activation amount, what it's made of, and
 * whether it fits the participant's budget.
 */
export function PlanHero({
  amount,
  activationPercentage,
  goalAmount,
  status,
  suggestions,
  currency,
}: {
  amount: number;
  activationPercentage?: number;
  goalAmount?: number;
  status: AffordabilityStatus;
  suggestions: string[];
  currency?: string;
}) {
  const message = AFFORDABILITY_MESSAGES[status];
  const style = STATUS_STYLES[message.tone];

  return (
    <AppSurfaceCard>
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:gap-8">
        <div>
          <Typography variant="body-sm" className="text-muted-soft">
            Your activation amount
          </Typography>
          <div className="mt-1 flex flex-wrap items-baseline gap-3">
            <Typography
              as="p"
              variant="h3"
              className="font-display text-[40px] leading-none font-bold text-ink-heading"
            >
              {formatCurrency(amount, currency)}
            </Typography>
            <StatusChip tone="muted">Estimate</StatusChip>
          </div>
          {activationPercentage != null && goalAmount != null ? (
            <Typography variant="body-sm" className="mt-3 max-w-sm text-ink-heading/80">
              That's {activationPercentage}% of your {formatCurrency(goalAmount, currency)} goal.
              You pay it once to activate this program, either all at once or
              spread over monthly payments.
            </Typography>
          ) : null}
        </div>

        <div className="border-t border-line pt-5 md:border-t-0 md:border-l md:pt-0 md:pl-8">
          <div className="flex items-start gap-2.5">
            <style.icon className={cn("mt-0.5 size-5 shrink-0", style.iconClass)} />
            <div className="min-w-0">
              <Typography variant="label" className="text-ink-heading">
                {message.title}
              </Typography>
              <Typography variant="body-sm" className="mt-1 text-ink-heading/80">
                {message.body}
              </Typography>
            </div>
          </div>
          {/* When a plan fits, the list below already marks it; the
              suggestions only help when nothing fits yet. */}
          {!message.canProceed && suggestions.length > 0 ? (
            <ul className="mt-3 space-y-1.5 pl-7.5">
              {suggestions.map((text) => (
                <li key={text} className="flex gap-2">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                  <Typography variant="body-sm" className="text-ink-heading">
                    {text}
                  </Typography>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </AppSurfaceCard>
  );
}

function FitChip({ fits, oneTime }: { fits?: boolean; oneTime?: boolean }) {
  if (fits == null) return null;
  const label = oneTime
    ? fits
      ? "Covered by your savings"
      : "More than your savings"
    : fits
      ? "Fits your budget"
      : "Above your budget";
  return <StatusChip tone={fits ? "success" : "muted"}>{label}</StatusChip>;
}

function OptionRow({
  title,
  detail,
  chip,
  selected,
  selectable,
  onSelect,
}: {
  title: string;
  detail: string;
  chip: ReactNode;
  selected: boolean;
  selectable: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={!selectable}
      onClick={onSelect}
      className={cn(
        "flex w-full items-start gap-3 px-4 py-3.5 text-left transition sm:items-center sm:px-5",
        "focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-primary",
        selected ? "bg-info-bg" : "hover:bg-bg-card",
        !selectable && "cursor-not-allowed opacity-60 hover:bg-transparent",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 sm:mt-0",
          selected ? "border-primary" : "border-line",
        )}
      >
        {selected ? <span className="size-2.5 rounded-full bg-primary" /> : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <span className="min-w-0">
          <Typography as="span" variant="label" className="block text-ink-heading">
            {title}
          </Typography>
          <Typography as="span" variant="body-sm" className="block text-muted-soft">
            {detail}
          </Typography>
        </span>
        <span className="shrink-0 self-start sm:self-auto">{chip}</span>
      </span>
    </button>
  );
}

/**
 * Every way to pay, as one list: one-time first (the only one checkout takes
 * today), then the monthly plans from fastest to longest.
 */
export function PaymentOptionList({
  options,
  oneTimeAmount,
  oneTimeAffordable,
  choice,
  canProceed,
  oneTimeSelectable,
  onSelect,
  currency,
}: {
  options: ActivationOption[];
  oneTimeAmount: number;
  oneTimeAffordable?: boolean;
  choice: PlanChoice | null;
  canProceed: boolean;
  oneTimeSelectable: boolean;
  onSelect: (choice: PlanChoice) => void;
  currency?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="How you'll pay"
      className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-white shadow-app-card"
    >
      <OptionRow
        title={optionTitle(null, oneTimeAmount, currency)}
        detail={optionDetail(null, currency)}
        chip={<FitChip fits={oneTimeAffordable} oneTime />}
        selected={choice === "one_time"}
        selectable={oneTimeSelectable}
        onSelect={() => onSelect("one_time")}
      />
      {options.map((option) => (
        <OptionRow
          key={option.label}
          title={optionTitle(option, oneTimeAmount, currency)}
          detail={optionDetail(option, currency)}
          chip={<FitChip fits={option.affordable} />}
          selected={choice === option.label}
          selectable={canProceed && option.affordable}
          onSelect={() => onSelect(option.label)}
        />
      ))}
    </div>
  );
}

type TimelineStepProps = {
  /** Where the step falls in time, for ordering. */
  at?: string;
  done?: boolean;
  last?: boolean;
  title: string;
  value: string;
  note?: string;
};

function TimelineStep({ done, last, title, value, note }: TimelineStepProps) {
  return (
    <li className={cn("relative flex gap-3", !last && "pb-5")}>
      {last ? null : (
        <span aria-hidden className="absolute top-6 bottom-0 left-[9px] w-px bg-line" />
      )}
      <span
        aria-hidden
        className={cn(
          "relative mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2",
          done ? "border-success bg-success text-white" : "border-line bg-white",
        )}
      >
        {done ? <CheckCircle2 className="size-3.5" /> : null}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
          <Typography variant="label" className="text-ink-heading">
            {title}
          </Typography>
          <Typography variant="body-sm" className="font-semibold text-ink-heading">
            {value}
          </Typography>
        </div>
        {note ? (
          <Typography variant="caption" color="muted" className="mt-0.5 block max-w-prose">
            {note}
          </Typography>
        ) : null}
      </div>
    </li>
  );
}

/**
 * What follows the activation payment for one option, as a short timeline.
 * Before payment the dates assume paying today; after, they count from the
 * payment date.
 */
export function PlanTimeline({
  projection,
  monthly,
  paidAt,
}: {
  projection?: OptionProjection;
  /** A monthly plan adds "Last payment". */
  monthly?: boolean;
  paidAt?: string;
}) {
  if (projection?.status !== "projected")
    return (
      <AppSurfaceCard padding="md">
        <Typography variant="body-sm" className="text-muted-soft">
          {PROJECTION_UNAVAILABLE}
        </Typography>
      </AppSurfaceCard>
    );

  const range = projection.estimatedFundingRange;
  const start: TimelineStepProps = paidAt
    ? { done: true, title: "Activation paid", value: formatProjectionDate(paidAt) }
    : {
        title: monthly ? "First payment" : "You pay",
        value: formatProjectionDate(projection.growthPeriodStartDate),
        note: "The dates below assume you pay today.",
      };
  const later: TimelineStepProps[] = [
    {
      at: projection.growthPeriodStartDate,
      title: "Growth period",
      value: `${formatProjectionDate(projection.growthPeriodStartDate)} to ${formatProjectionDate(projection.growthPeriodCompletionDate)}`,
      note: "A set waiting period after activation, before you can become eligible.",
    },
    {
      at: projection.eligibilityDate,
      title: "Eligible from",
      value: formatProjectionDate(projection.eligibilityDate),
    },
    ...(monthly && projection.activationCompletionDate
      ? [
          {
            at: projection.activationCompletionDate,
            title: "Last payment",
            value: formatProjectionDate(projection.activationCompletionDate),
          },
        ]
      : []),
    ...(range
      ? [
          {
            at: range.earliest,
            title: "Estimated funding window",
            value: `${formatProjectionDate(range.earliest)} to ${formatProjectionDate(range.latest)}`,
            note: "Funding isn't available in Phase 1. This window is a planning estimate, not a promise.",
          },
        ]
      : []),
  ];
  const time = (step: TimelineStepProps) => (step.at ? new Date(step.at).getTime() : 0);
  const steps = [start, ...later.sort((a, b) => time(a) - time(b))];

  return (
    <AppSurfaceCard>
      <ol>
        {steps.map((step, index) => (
          <TimelineStep key={step.title} {...step} last={index === steps.length - 1} />
        ))}
      </ol>
    </AppSurfaceCard>
  );
}

/** Small print under the plan: when it was worked out, and a way to redo it. */
export function PlanFooter({
  updatedAt,
  projection,
  onRecalculate,
  recalculating,
}: {
  updatedAt: string;
  projection?: PlanProjection;
  onRecalculate?: () => void;
  recalculating?: boolean;
}) {
  const basis =
    projection?.status === "projected"
      ? `${PROJECTION_BASIS_LABELS[projection.basis]} ${formatProjectionDate(projection.basisDate)}. `
      : "";
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-1">
      <Typography variant="caption" color="muted" className="max-w-2xl">
        {basis}Plan updated{" "}
        {new Date(updatedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}.
        It updates by itself when your Success Profile or the program's rules change.
      </Typography>
      {onRecalculate ? (
        <button
          type="button"
          onClick={onRecalculate}
          disabled={recalculating}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-info hover:underline disabled:opacity-60"
        >
          {recalculating ? <ButtonSpinner className="size-3.5" /> : <RefreshCw className="size-3.5" />}
          Recalculate now
        </button>
      ) : null}
    </div>
  );
}

/* --- Paid plan --- */

/** Top of a paid plan: what was paid, when, and where the receipt is. */
export function PaidActivationSummary({
  amount,
  optionLabel,
  paidAt,
  activationPercentage,
  goalAmount,
  receiptTo,
  currency,
}: {
  amount: number;
  optionLabel: string;
  paidAt?: string;
  activationPercentage?: number;
  goalAmount?: number;
  receiptTo: string;
  currency?: string;
}) {
  return (
    <div className="rounded-panel border border-success/25 bg-success-bg px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <CheckCircle2 className="mt-1 size-6 shrink-0 text-success" />
          <div className="min-w-0">
            <Typography variant="label" className="text-ink-heading">
              Your activation is paid
            </Typography>
            <Typography
              as="p"
              variant="h3"
              className="mt-1 font-display text-[40px] leading-none font-bold text-ink-heading"
            >
              {formatCurrency(amount, currency)}
            </Typography>
            <Typography variant="body-sm" className="mt-3 max-w-md text-ink-heading/80">
              {optionLabel}
              {paidAt ? ` on ${formatProjectionDate(paidAt)}` : null}.
              {activationPercentage != null && goalAmount != null
                ? ` That's ${activationPercentage}% of your ${formatCurrency(goalAmount, currency)} goal.`
                : null}{" "}
              There's nothing else you need to do for this program right now.
            </Typography>
          </div>
        </div>
        <GoldButton variant="ghost-outline" asChild>
          <Link to={receiptTo}>View receipt</Link>
        </GoldButton>
      </div>
    </div>
  );
}
