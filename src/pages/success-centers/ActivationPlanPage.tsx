import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useParams } from "react-router-dom";
import { BookOpen, Calculator } from "lucide-react";
import { toast } from "sonner";

import {
  PaidActivationSummary,
  PaymentOptionList,
  PlanFooter,
  PlanHero,
  PlanTimeline,
  ProjectionNotice,
  StepHeading,
} from "@/components/activation/ActivationPlanParts";
import { EmptyState } from "@/components/common/EmptyState";
import { FormCommon, Input } from "@/components/common/FormCommon";
import { GoldButton } from "@/components/common/GoldButton";
import { Spinner } from "@/components/common/LoadingScreen";
import { ButtonSpinner } from "@/components/common/LoadingStates";
import { Typography } from "@/components/common/Typography";
import {
  AppPageContainer,
  AppSurfaceCard,
  ParticipantPageHeader,
} from "@/components/member/app";
import { Button } from "@/components/ui/button";
import {
  ACTIVATION_BLOCKERS,
  AFFORDABILITY_MESSAGES,
  isActivationErrorCode,
  optionTitle,
} from "@/lib/activation/labels";
import {
  getApiErrorCode,
  getApiErrorMessage,
  isNotFoundError,
} from "@/lib/api/getApiErrorMessage";
import { useAppSelector } from "@/store/hooks";
import {
  useCalculateActivationMutation,
  useGetActivationPlanQuery,
  useSelectActivationOptionMutation,
} from "@/store/api/activationApi";
import {
  useListMySelectionsQuery,
  useUpdateSelectionGoalMutation,
} from "@/store/api/successCenterBrowseApi";
import {
  goalAmountFormSchema,
  type GoalAmountFormValues,
} from "@/lib/schemas/successCenterSelection";
import type { ActivationPlan, PlanChoice } from "@/types/activation";
import type { SuccessCenterSelection } from "@/types/successCenterSelections";
import {
  ROUTES,
  checkoutPath,
  paymentDetailPath,
  successCenterProgramPath,
} from "@/utils/constants";

type Choice = PlanChoice | null;

export default function ActivationPlanPage() {
  const { selectionId = "" } = useParams();
  const selectionsQuery = useListMySelectionsQuery();
  const selection = selectionsQuery.data?.find((item) => item._id === selectionId);
  // Planning-only programs never have a plan, so don't ask for one (a 404).
  const knownPlanningOnly = selection?.programId?.programType === "planning";
  // Refetch on every visit: the server brings the plan up to date with the
  // current rules, profile and payment date when it's read.
  const planQuery = useGetActivationPlanQuery(selectionId, {
    skip: !selectionId || selectionsQuery.isLoading || knownPlanningOnly,
    refetchOnMountOrArgChange: true,
  });
  const [calculate, calcState] = useCalculateActivationMutation();

  // No stored plan yet (404) → calculate one, once, automatically.
  const noStoredPlan = planQuery.isError && isNotFoundError(planQuery.error);
  const autoCalculated = useRef(false);
  useEffect(() => {
    if (!noStoredPlan || autoCalculated.current) return;
    autoCalculated.current = true;
    void calculate(selectionId);
  }, [noStoredPlan, calculate, selectionId]);

  const plan = planQuery.currentData;
  const isPlanningOnly = knownPlanningOnly || calcState.data?.activationRequired === false;

  const header = (
    <ParticipantPageHeader
      overline="My Recommendation & Projections"
      title={selection?.programId?.name ?? "Your recommendation"}
      subtitle={selection?.categoryId?.name}
      actions={
        <GoldButton variant="ghost-outline" asChild>
          <Link to={ROUTES.MY_SELECTIONS}>My selections</Link>
        </GoldButton>
      }
    />
  );

  if (isPlanningOnly) {
    return (
      <AppPageContainer>
        {header}
        <EmptyState
          icon={BookOpen}
          title="No activation needed for this program"
          description="This is a planning and education program, so there's no activation requirement or payment. Explore its guidance at your own pace."
          action={
            selection?.programId ? (
              <GoldButton asChild>
                <Link to={successCenterProgramPath(selection.programId._id)}>
                  View program
                </Link>
              </GoldButton>
            ) : undefined
          }
        />
      </AppPageContainer>
    );
  }

  if (plan && selection?.activationStatus === "paid") {
    return (
      <AppPageContainer>
        {header}
        <PaidPlanView plan={plan} selection={selection} />
      </AppPageContainer>
    );
  }

  if (plan) {
    return (
      <AppPageContainer>
        {header}
        <PlanView
          plan={plan}
          selectionId={selectionId}
          recalculate={calculate}
          recalculating={calcState.isLoading}
        />
      </AppPageContainer>
    );
  }

  const calcError = calcState.isError ? calcState.error : undefined;
  const lookupFailed = planQuery.isError && !noStoredPlan;

  if (calcError || lookupFailed) {
    const error = calcError ?? planQuery.error;
    const code = getApiErrorCode(error);
    const blocker = isActivationErrorCode(code) ? ACTIVATION_BLOCKERS[code] : null;
    const notFound = !blocker && isNotFoundError(error);

    return (
      <AppPageContainer>
        {header}
        {blocker ? (
          <EmptyState
            icon={Calculator}
            title={blocker.title}
            description={blocker.body}
            action={
              code === "GOAL_AMOUNT_REQUIRED" ? (
                <AddGoalForm
                  selectionId={selectionId}
                  onSaved={() => void calculate(selectionId)}
                />
              ) : (
                <GoldButton asChild>
                  <Link to={blocker.actionTo}>{blocker.actionLabel}</Link>
                </GoldButton>
              )
            }
          />
        ) : (
          <EmptyState
            icon={Calculator}
            variant={notFound ? "default" : "error"}
            title={
              notFound
                ? "Selection not found"
                : "We couldn't calculate your plan right now"
            }
            description={
              notFound
                ? "That program selection doesn't exist or isn't yours."
                : "Please try again in a moment."
            }
            action={
              notFound ? (
                <GoldButton asChild>
                  <Link to={ROUTES.MY_SELECTIONS}>Go to My selections</Link>
                </GoldButton>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void calculate(selectionId)}
                >
                  Try again
                </Button>
              )
            }
          />
        )}
      </AppPageContainer>
    );
  }

  // Loading the stored plan, or calculating a first one.
  return (
    <AppPageContainer>
      {header}
      <div className="flex min-h-48 flex-col items-center justify-center gap-3">
        <Spinner />
        <Typography variant="body-sm" color="muted">
          {calcState.isLoading
            ? "Preparing your recommendation…"
            : "Loading your recommendation…"}
        </Typography>
      </div>
    </AppPageContainer>
  );
}

/**
 * After payment there's nothing left to choose: what was paid, then the
 * estimated dates that follow. No option list or Recalculate.
 */
function PaidPlanView({
  plan,
  selection,
}: {
  plan: ActivationPlan;
  selection: SuccessCenterSelection;
}) {
  const currency = useAppSelector((state) => state.auth.user?.preferredCurrency);
  const firstOption = plan.options[0];
  // Checkout charges the one-time amount today; a monthly choice would be
  // the paid option once installments exist.
  const monthlyChoice = plan.options.find((option) => option.label === plan.selectedOption);
  const paid = monthlyChoice
    ? {
        amount: monthlyChoice.totalActivationRequirement,
        label: `Paid monthly: ${optionTitle(monthlyChoice, 0, currency)}`,
        projection: monthlyChoice.projection,
      }
    : {
        amount: plan.oneTimeOption.totalActivationRequirement,
        label: "Paid all at once",
        projection: plan.oneTimeOption.projection,
      };

  return (
    <div className="space-y-6">
      <PaidActivationSummary
        amount={paid.amount}
        optionLabel={paid.label}
        paidAt={selection.activationPaidAt}
        activationPercentage={firstOption?.activationPercentage}
        goalAmount={firstOption?.totalGoal}
        receiptTo={
          selection.activationPaymentId
            ? paymentDetailPath(selection.activationPaymentId)
            : ROUTES.BILLING
        }
        currency={currency}
      />
      <section className="space-y-3">
        <StepHeading
          title="What happens next"
          hint="Estimated dates, counted from your payment."
        />
        <PlanTimeline
          projection={paid.projection}
          monthly={Boolean(monthlyChoice)}
          paidAt={selection.activationPaidAt}
        />
      </section>
      <ProjectionNotice projection={plan.projection} />
      <PlanFooter updatedAt={plan.updatedAt} projection={plan.projection} />
    </div>
  );
}

function PlanView({
  plan,
  selectionId,
  recalculate,
  recalculating,
}: {
  plan: ActivationPlan;
  selectionId: string;
  recalculate: ReturnType<typeof useCalculateActivationMutation>[0];
  recalculating: boolean;
}) {
  const currency = useAppSelector((state) => state.auth.user?.preferredCurrency);
  // The participant's choice is stored with the plan, so it survives reloads.
  const [choice, setChoice] = useState<Choice>(plan.selectedOption ?? null);
  const [saveChoice] = useSelectActivationOptionMutation();
  const { canProceed } = AFFORDABILITY_MESSAGES[plan.affordabilityStatus];
  const firstOption = plan.options[0];
  // The full one-time payment has to come from current savings.
  const oneTimeSelectable = canProceed && plan.oneTimeOption.affordable !== false;
  const chosenMonthly = plan.options.find((option) => option.label === choice) ?? null;
  // The timeline follows the choice; before one is made it shows paying at once.
  const timelineProjection = chosenMonthly
    ? chosenMonthly.projection
    : plan.oneTimeOption.projection;

  const choose = async (next: PlanChoice) => {
    const previous = choice;
    setChoice(next);
    try {
      await saveChoice({ selectionId, option: next }).unwrap();
    } catch (error) {
      setChoice(previous);
      toast.error(getApiErrorMessage(error, "Could not save your choice."));
    }
  };

  const onRecalculate = async () => {
    try {
      const result = await recalculate(selectionId).unwrap();
      // Options may have changed, so a previous choice no longer applies.
      setChoice(null);
      toast.success(
        result.activationRequired
          ? "Your plan has been recalculated."
          : "This program no longer needs activation.",
      );
    } catch (error) {
      const code = getApiErrorCode(error);
      toast.error(
        isActivationErrorCode(code)
          ? ACTIVATION_BLOCKERS[code].title
          : getApiErrorMessage(error, "Could not recalculate your plan."),
      );
    }
  };

  return (
    <div className="space-y-6">
      <PlanHero
        amount={plan.oneTimeOption.totalActivationRequirement}
        activationPercentage={firstOption?.activationPercentage}
        goalAmount={firstOption?.totalGoal}
        status={plan.affordabilityStatus}
        suggestions={plan.suggestedAlternatives}
        currency={currency}
      />

      <section className="space-y-3">
        <StepHeading
          step={1}
          title={canProceed ? "Choose how to pay" : "Your payment options"}
          hint={
            canProceed
              ? "Pick one. Options that don't fit your budget can't be chosen."
              : "None of these fit your budget yet. The suggestions above can change that."
          }
        />
        <PaymentOptionList
          options={plan.options}
          oneTimeAmount={plan.oneTimeOption.totalActivationRequirement}
          oneTimeAffordable={plan.oneTimeOption.affordable}
          choice={choice}
          canProceed={canProceed}
          oneTimeSelectable={oneTimeSelectable}
          onSelect={(next) => void choose(next)}
          currency={currency}
        />
        {canProceed && plan.options.length > 0 ? (
          <Typography variant="caption" color="muted" className="block px-1">
            Monthly payments aren't available yet. You can still pick one and
            start it when they are.
          </Typography>
        ) : null}
      </section>

      {canProceed ? (
        <section className="space-y-3">
          <StepHeading
            step={2}
            title="What happens after you pay"
            hint={
              chosenMonthly
                ? `Estimated dates for ${optionTitle(chosenMonthly, 0, currency)}.`
                : "Estimated dates if you pay all at once."
            }
          />
          <PlanTimeline projection={timelineProjection} monthly={Boolean(chosenMonthly)} />
        </section>
      ) : null}

      <section className="space-y-3">
        {canProceed ? <StepHeading step={3} title="Pay your activation" /> : null}
        <AppSurfaceCard padding="md">
          {canProceed ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Typography variant="body-sm" className="max-w-xl text-muted-soft">
                {choice === "one_time"
                  ? "You'll check the amount and accept the checkout acknowledgment before paying."
                  : choice
                    ? oneTimeSelectable
                      ? "Monthly payments aren't available yet. To pay now, choose to pay all at once."
                      : "Monthly payments aren't available yet. Your choice is saved, and you can start it when they are."
                    : "Choose how to pay in step 1 first."}
              </Typography>
              {/* TODO(installments): paced options pay their first installment
                  once installment scheduling exists; one-time only for now. */}
              {choice === "one_time" ? (
                <GoldButton asChild>
                  <Link to={checkoutPath("program_activation", selectionId)}>
                    Continue to payment
                  </Link>
                </GoldButton>
              ) : (
                <GoldButton disabled>Continue to payment</GoldButton>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Typography variant="body-sm" className="max-w-xl text-muted-soft">
                Once you've tried the suggestions above, your plan updates the
                next time you open it.
              </Typography>
              <div className="flex flex-wrap gap-2">
                <GoldButton variant="ghost-outline" asChild>
                  <Link to={ROUTES.QUESTIONNAIRE}>Update Success Profile</Link>
                </GoldButton>
                <GoldButton variant="ghost-outline" asChild>
                  <Link to={ROUTES.SUCCESS_CENTERS}>Explore other programs</Link>
                </GoldButton>
              </div>
            </div>
          )}
        </AppSurfaceCard>
      </section>

      <ProjectionNotice projection={plan.projection} />
      <PlanFooter
        updatedAt={plan.updatedAt}
        projection={plan.projection}
        onRecalculate={() => void onRecalculate()}
        recalculating={recalculating}
      />
    </div>
  );
}

/** Adds the missing goal amount to the selection, then recalculates. */
function AddGoalForm({ selectionId, onSaved }: { selectionId: string; onSaved: () => void }) {
  const currency = useAppSelector((state) => state.auth.user?.preferredCurrency);
  const [updateGoal, updateState] = useUpdateSelectionGoalMutation();
  const form = useForm<GoalAmountFormValues>({
    resolver: zodResolver(goalAmountFormSchema),
    defaultValues: { goalAmount: "" },
  });

  const onSubmit = async ({ goalAmount }: GoalAmountFormValues) => {
    try {
      await updateGoal({ id: selectionId, goalAmount: Number(goalAmount) }).unwrap();
      onSaved();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not save your goal amount."));
    }
  };

  return (
    <FormCommon form={form} onSubmit={onSubmit} className="mx-auto w-full max-w-xs space-y-3 text-left">
      <Input
        control={form.control}
        name="goalAmount"
        label={`Goal amount${currency ? ` (${currency.toUpperCase()})` : ""}`}
        required
        placeholder="12000"
        type="number"
        min={0}
        step="any"
        inputMode="decimal"
      />
      <GoldButton type="submit" className="w-full" disabled={updateState.isLoading}>
        {updateState.isLoading ? <ButtonSpinner className="size-4" /> : null}
        Save and calculate my plan
      </GoldButton>
    </FormCommon>
  );
}
