import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, BadgeCheck, Layers, Sparkles } from "lucide-react";

import { EmptyState } from "@/components/common/EmptyState";
import { GoldButton } from "@/components/common/GoldButton";
import { Spinner } from "@/components/common/LoadingScreen";
import { Typography } from "@/components/common/Typography";
import {
  AppPageContainer,
  AppSurfaceCard,
  InfoCallout,
  ParticipantPageHeader,
  SectionLabel,
  StatusChip,
} from "@/components/member/app";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/api/getApiErrorMessage";
import type { CheckoutPlanOption } from "@/lib/api/enrollment";
import { toCheckoutOption } from "@/lib/founder-plans/checkout";
import { formatPlanPrice } from "@/lib/founder-plans/labels";
import { useListFounderPlansQuery } from "@/store/api/founderPlansApi";
import { useGetMyStatusQuery } from "@/store/api/meApi";
import { formatCurrency } from "@/lib/app/greeting";
import { useListFundingAccessPlansQuery } from "@/store/api/paymentsApi";
import { ROUTES, checkoutPath } from "@/utils/constants";
import { cn } from "@/lib/utils";

export default function EnrollmentPage() {
  const navigate = useNavigate();
  const plansQuery = useListFounderPlansQuery();
  // Founder prices use the checkout currency the Funding Access plans carry.
  const currency = useListFundingAccessPlansQuery().data?.[0]?.currency ?? undefined;
  const statusQuery = useGetMyStatusQuery();
  const planningActive = statusQuery.data?.planningAccessStatus === "active";
  const plans = (plansQuery.data ?? []).map(toCheckoutOption);
  const founding = plans.filter((plan) => !plan.separateOffer);
  const founderStack = plans.filter((plan) => plan.separateOffer);

  return (
    <AppPageContainer>
      <ParticipantPageHeader
        overline="Funding Access"
        title="Choose your Funding Access plan"
        subtitle={
          <>
            Choose the level of Funding Access that matches the number of
            Success Center categories you want to plan. Pricing and access
            options are administrator-configurable. Planning Access:{" "}
            <StatusChip
              tone={planningActive ? "success" : "muted"}
              className="ml-1 align-middle normal-case tracking-normal"
            >
              {planningActive ? "Active" : "Not Active"}
            </StatusChip>
          </>
        }
        actions={
          <GoldButton variant="ghost-outline" asChild>
            <Link to={ROUTES.BILLING}>View Funding Access Payment History</Link>
          </GoldButton>
        }
      />

      <InfoCallout className="mb-6">
        Funding Access unlocks Success Center selection, personalized BMIS
        planning, budget recommendations, and projected timelines. Phase 1 does
        not include funding activation or distribution.
      </InfoCallout>

      <FundingAccessPlans />

      {plansQuery.isLoading ? (
        <div className="flex min-h-48 items-center justify-center">
          <Spinner />
        </div>
      ) : plansQuery.isError ? (
        <EmptyState
          icon={Layers}
          variant="error"
          title="Could not load founder plans"
          description={getApiErrorMessage(
            plansQuery.error,
            "Enrollment prices could not be loaded.",
          )}
          action={
            <Button type="button" variant="outline" onClick={plansQuery.refetch}>
              Try again
            </Button>
          }
        />
      ) : founding.length === 0 && founderStack.length === 0 ? (
        <EmptyState
          icon={Layers}
          title="No enrollment plans available"
          description="Founder plans will appear here once an admin creates and activates them."
          variant="muted"
        />
      ) : (
        <>
          {founding.length > 0 ? (
            <>
              <div className="mb-3 flex items-center gap-2">
                <SectionLabel tone="info">Founder plans</SectionLabel>
              </div>
              <div className="mb-8 grid gap-4 md:grid-cols-2">
                {founding.map((plan) => (
                  <PlanCard
                    key={plan.plan}
                    plan={plan}
                    currency={currency}
                    onCheckout={() =>
                      navigate(checkoutPath("founder_tier", plan.plan))
                    }
                  />
                ))}
              </div>
            </>
          ) : null}

          {founderStack.length > 0 ? (
            <>
              <div className="mb-3 flex items-center gap-2">
                <SectionLabel tone="navy">Separate offer</SectionLabel>
                <StatusChip tone="navy">Premium</StatusChip>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {founderStack.map((plan) => (
                  <PlanCard
                    key={plan.plan}
                    plan={plan}
                    currency={currency}
                    featured
                    onCheckout={() =>
                      navigate(checkoutPath("founder_tier", plan.plan))
                    }
                  />
                ))}
              </div>
            </>
          ) : null}
        </>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-soft">
        <Link
          to={ROUTES.SUCCESS_CENTERS}
          className="font-semibold text-info hover:underline"
        >
          Browse Success Centers
        </Link>
        <span className="text-line">·</span>
        <Link
          to={ROUTES.BILLING}
          className="font-semibold text-ink-heading hover:underline"
        >
          View Funding Access Payment History
        </Link>
      </div>
    </AppPageContainer>
  );
}

/** Funding Access plans — prices/allowances come from the pricing settings. */
function FundingAccessPlans() {
  const navigate = useNavigate();
  const fundingQuery = useListFundingAccessPlansQuery();
  const plans = fundingQuery.data ?? [];

  // Optional section: hide quietly while loading or if none are configured.
  if (fundingQuery.isLoading || plans.length === 0) return null;

  return (
    <>
      <div className="mb-3 flex items-center gap-2">
        <SectionLabel tone="info">Funding Access plans</SectionLabel>
      </div>
      <div className="mb-8 grid gap-4 md:grid-cols-2">
        {plans.map((plan) => (
          <AppSurfaceCard key={plan.key} className="flex flex-col">
            <SectionLabel tone="gold">Funding Access</SectionLabel>
            <Typography
              as="h2"
              variant="h5"
              className="mt-3 font-display text-[18px] font-bold text-ink-heading sm:text-[20px]"
            >
              {plan.label}
            </Typography>
            <div className="mt-4 flex items-baseline gap-1">
              <span className="font-display text-[32px] font-bold tracking-tight text-ink-heading">
                {plan.currency
                  ? formatCurrency(plan.price, plan.currency)
                  : formatCurrency(plan.price)}
              </span>
              <span className="text-sm text-muted-soft">one-time</span>
            </div>
            <Typography variant="body-sm" className="mt-3 flex-1 text-muted-soft">
              Unlocks Success Center planning
              {plan.programAllowance != null
                ? ` for up to ${plan.programAllowance} program${plan.programAllowance === 1 ? "" : "s"}`
                : ""}
              . Planning and projections only — not guaranteed funding.
            </Typography>
            <GoldButton
              className="mt-6 w-full"
              onClick={() => navigate(checkoutPath("funding_access", plan.key))}
            >
              Continue to checkout
              <ArrowRight className="size-4" />
            </GoldButton>
          </AppSurfaceCard>
        ))}
      </div>
    </>
  );
}

function PlanCard({
  plan,
  currency,
  featured,
  onCheckout,
}: {
  plan: CheckoutPlanOption;
  currency?: string;
  featured?: boolean;
  onCheckout: () => void;
}) {
  return (
    <AppSurfaceCard
      className={cn(
        "flex flex-col",
        featured && "border-info/25 bg-gradient-to-br from-white to-info-bg/60",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <SectionLabel tone={featured ? "navy" : "info"}>
          {featured ? "Premium tier" : "Founder plan"}
        </SectionLabel>
        {featured ? (
          <span className="flex size-9 items-center justify-center rounded-lg bg-info/10 text-info">
            <Sparkles className="size-4" />
          </span>
        ) : (
          <span className="flex size-9 items-center justify-center rounded-lg bg-bg-icon text-gold-deep">
            <BadgeCheck className="size-4" />
          </span>
        )}
      </div>

      <Typography
        as="h2"
        variant="h5"
        className="mt-3 font-display text-[18px] font-bold text-ink-heading sm:text-[20px]"
      >
        {plan.title}
      </Typography>

      <div className="mt-4 flex items-baseline gap-1">
        <span className="font-display text-[32px] font-bold tracking-tight text-ink-heading">
          {formatPlanPrice(plan.price, currency)}
        </span>
        <span className="text-sm text-muted-soft">one-time</span>
      </div>

      <Typography variant="body-sm" className="mt-3 flex-1 text-muted-soft">
        {plan.subtitle}. Includes {plan.centerLimit} success center program
        {plan.centerLimit === 1 ? "" : "s"}. Recurring billing is not live in
        Phase 1.
      </Typography>

      <GoldButton className="mt-6 w-full" onClick={onCheckout}>
        Continue to checkout
        <ArrowRight className="size-4" />
      </GoldButton>
    </AppSurfaceCard>
  );
}
