import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useParams } from "react-router-dom";
import { BookOpen, Calculator, RefreshCw } from "lucide-react";
import { toast } from "sonner";

import {
  ActivationSummary,
  AffordabilityNotice,
  OneTimeOptionCard,
  PacedOptionCard,
  ProjectionNotice,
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
  SectionLabel,
} from "@/components/member/app";
import { Button } from "@/components/ui/button";
import {
  ACTIVATION_BLOCKERS,
  AFFORDABILITY_MESSAGES,
  isActivationErrorCode,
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
import {
  ROUTES,
  checkoutPath,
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

  if (plan) {
    return (
      <AppPageContainer>
        {header}
        <PlanView
          plan={plan}
          activationPaid={selection?.activationStatus === "paid"}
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

function PlanView({
  plan,
  activationPaid,
  selectionId,
  recalculate,
  recalculating,
}: {
  plan: ActivationPlan;
  activationPaid: boolean;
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
          ? "Your recommendation has been recalculated."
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
    <div className="space-y-5">
      <ProjectionNotice projection={plan.projection} />

      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <ActivationSummary
          totalActivationRequirement={plan.oneTimeOption.totalActivationRequirement}
          activationPercentage={firstOption?.activationPercentage}
          goalAmount={firstOption?.totalGoal}
          calculatedAt={plan.updatedAt}
          currency={currency}
        />
        <AffordabilityNotice
          status={plan.affordabilityStatus}
          suggestedAlternatives={plan.suggestedAlternatives}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionLabel tone="info">
          {canProceed ? "Choose your activation option" : "Your activation options"}
        </SectionLabel>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={recalculating}
          onClick={() => void onRecalculate()}
        >
          {recalculating ? <ButtonSpinner className="size-4" /> : <RefreshCw />}
          Recalculate
        </Button>
      </div>

      <div role="radiogroup" aria-label="Activation options" className="space-y-4">
        <div className="grid gap-4 md:grid-cols-3">
          {plan.options.map((option) => (
            <PacedOptionCard
              key={option.label}
              option={option}
              currency={currency}
              selected={choice === option.label}
              selectable={canProceed && option.affordable}
              onSelect={() => void choose(option.label)}
            />
          ))}
        </div>
        <OneTimeOptionCard
          totalActivationRequirement={plan.oneTimeOption.totalActivationRequirement}
          projection={plan.oneTimeOption.projection}
          affordable={plan.oneTimeOption.affordable}
          currency={currency}
          selected={choice === "one_time"}
          selectable={oneTimeSelectable}
          onSelect={() => void choose("one_time")}
        />
      </div>

      <AppSurfaceCard padding="md">
        {activationPaid ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Typography variant="body-sm" className="text-muted-soft">
              Your activation for this program is paid. See the receipt in your
              payment history.
            </Typography>
            <GoldButton variant="ghost-outline" asChild>
              <Link to={ROUTES.BILLING}>Payment history</Link>
            </GoldButton>
          </div>
        ) : canProceed ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Typography variant="body-sm" className="text-muted-soft">
              {choice === "one_time"
                ? "You'll review the amount and accept the checkout acknowledgment before paying."
                : choice
                  ? oneTimeSelectable
                    ? "Installment payments are coming soon. To pay now, choose the one-time option."
                    : "Installment payments are coming soon. Your choice is saved, and you'll be able to start this plan when they're available."
                  : "Choose an option above to continue."}
            </Typography>
            {/* TODO(installments): paced options pay their first installment
                once installment scheduling exists; one-time only for now. */}
            {choice === "one_time" ? (
              <GoldButton asChild>
                <Link to={checkoutPath("program_activation", selectionId)}>
                  Continue to activation payment
                </Link>
              </GoldButton>
            ) : choice ? (
              <GoldButton disabled>Continue to activation payment</GoldButton>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Typography variant="body-sm" className="text-muted-soft">
              Try the suggestions above, then recalculate to see an updated plan.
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
