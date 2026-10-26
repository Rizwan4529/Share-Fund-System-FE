import { useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { ProgramPickerField } from "@/components/admin/ProgramPickerField";
import { DrawerCommon } from "@/components/common/DrawerCommon";
import {
  Checkbox,
  FormCommon,
  Input,
  Select,
} from "@/components/common/FormCommon";
import { GoldButton } from "@/components/common/GoldButton";
import { Spinner } from "@/components/common/LoadingScreen";
import { ButtonSpinner } from "@/components/common/LoadingStates";
import { Typography } from "@/components/common/Typography";
import { InfoCallout } from "@/components/member/app";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/api/getApiErrorMessage";
import {
  founderPlanNameLabel,
  formatPlanPrice,
  programCountLabel,
  programIds,
} from "@/lib/founder-plans/labels";
import {
  founderPlanFormSchema,
  parseOptionalCap,
  type FounderPlanFormValues,
} from "@/lib/schemas/founderPlans";
import { formatSettingDate } from "@/lib/settings/value";
import {
  useCreateFounderPlanMutation,
  useGetFounderPlanByIdQuery,
  useUpdateFounderPlanMutation,
} from "../../store/api/founderPlansApi";
import { useListSuccessCenterProgramsQuery } from "../../store/api/successCentersApi";
import {
  FOUNDER_PLAN_BMIS_LEVELS,
  FOUNDER_PLAN_NAMES,
  FOUNDER_PLAN_PRIORITY_LEVELS,
  type FounderPlan,
  type FounderPlanName,
  type FounderPlanTermsEntry,
  type SuccessCenterProgramOption,
} from "@/types/founderPlans";

type FounderPlanFormDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  planId?: string | null;
  usedNames: FounderPlanName[];
};

const PRIORITY_OPTIONS = FOUNDER_PLAN_PRIORITY_LEVELS.map((value) => ({
  value,
  label: value.charAt(0).toUpperCase() + value.slice(1),
}));

const BMIS_OPTIONS = FOUNDER_PLAN_BMIS_LEVELS.map((value) => ({
  value,
  label: value.charAt(0).toUpperCase() + value.slice(1),
}));

const CREATE_DEFAULTS: FounderPlanFormValues = {
  name: "essential_100",
  price: "",
  includedSuccessCenters: [],
  eligiblePrograms: [],
  fundingCapStandard: "",
  fundingCapPremium: "",
  majorOneTimeProgramsEligible: false,
  priorityLevel: "standard",
  bmisPlanningLevel: "standard",
  founderBenefitsVersion: "v1",
  status: "active",
};

function toFormValues(plan: FounderPlan): FounderPlanFormValues {
  return {
    name: plan.name,
    price: String(plan.price),
    includedSuccessCenters: programIds(plan.includedSuccessCenters),
    eligiblePrograms: programIds(plan.eligiblePrograms),
    fundingCapStandard:
      plan.fundingCap?.standard == null ? "" : String(plan.fundingCap.standard),
    fundingCapPremium:
      plan.fundingCap?.premium == null ? "" : String(plan.fundingCap.premium),
    majorOneTimeProgramsEligible: Boolean(plan.majorOneTimeProgramsEligible),
    priorityLevel: plan.priorityLevel ?? "standard",
    bmisPlanningLevel: plan.bmisPlanningLevel ?? "standard",
    founderBenefitsVersion: plan.founderBenefitsVersion ?? "v1",
    status: plan.status,
  };
}

function toPayload(values: FounderPlanFormValues) {
  return {
    price: Number(values.price),
    includedSuccessCenters: values.includedSuccessCenters,
    eligiblePrograms: values.eligiblePrograms ?? [],
    fundingCap: {
      standard: parseOptionalCap(values.fundingCapStandard),
      premium: parseOptionalCap(values.fundingCapPremium),
    },
    majorOneTimeProgramsEligible: values.majorOneTimeProgramsEligible,
    priorityLevel: values.priorityLevel,
    bmisPlanningLevel: values.bmisPlanningLevel,
    founderBenefitsVersion: values.founderBenefitsVersion?.trim() || "v1",
    status: values.status,
  };
}

function actorName(updatedBy: FounderPlanTermsEntry["updatedBy"]): string | null {
  if (!updatedBy || typeof updatedBy === "string") return null;
  return (
    `${updatedBy.firstName ?? ""} ${updatedBy.lastName ?? ""}`.trim() ||
    updatedBy.email ||
    null
  );
}

/** Earlier terms of the plan, newest first. */
function TermsHistory({ entries }: { entries?: FounderPlanTermsEntry[] }) {
  const history = [...(entries ?? [])].reverse();
  return (
    <div className="space-y-3 border-t border-border pt-4">
      <Typography variant="label">Terms history</Typography>
      {history.length === 0 ? (
        <Typography variant="body-sm" color="muted">
          No earlier terms yet. Each change to the plan's terms is kept here.
        </Typography>
      ) : (
        <ol className="space-y-3">
          {history.map((entry, index) => {
            const terms = entry.terms;
            const by = actorName(entry.updatedBy);
            return (
              <li
                key={`${entry.at ?? "entry"}-${index}`}
                className="rounded-md border border-border bg-muted/30 px-3 py-2.5"
              >
                <Typography variant="body-sm" className="font-medium text-ink-heading">
                  {terms.founderBenefitsVersion ?? "—"} ·{" "}
                  {terms.price != null ? formatPlanPrice(terms.price) : "—"} ·{" "}
                  {programCountLabel(terms.includedSuccessCenters?.length ?? 0)}
                </Typography>
                <Typography variant="body-sm" color="muted" className="mt-1">
                  Replaced {formatSettingDate(entry.at)}
                  {by ? ` by ${by}` : ""}
                </Typography>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

export function FounderPlanFormDrawer({
  open,
  onOpenChange,
  mode,
  planId,
  usedNames,
}: FounderPlanFormDrawerProps) {
  const close = () => onOpenChange(false);
  const programsQuery = useListSuccessCenterProgramsQuery(undefined, {
    skip: !open,
  });
  const planQuery = useGetFounderPlanByIdQuery(planId ?? "", {
    skip: !open || mode !== "edit" || !planId,
  });

  const availableNames = useMemo(
    () =>
      FOUNDER_PLAN_NAMES.filter(
        (name) => mode === "edit" || !usedNames.includes(name),
      ),
    [mode, usedNames],
  );

  const plan = mode === "edit" ? planQuery.data : undefined;
  const loadingEdit = mode === "edit" && !plan;

  return (
    <DrawerCommon
      open={open}
      onOpenChange={onOpenChange}
      title={mode === "create" ? "Add founder plan" : "Edit founder plan"}
      description="Prices, included programs, caps, and eligibility are stored on the plan — they are never hard-coded."
    >
      {!open ? null : loadingEdit ? (
        planQuery.isError ? (
          <Typography variant="body-sm" className="text-destructive">
            {getApiErrorMessage(planQuery.error, "Could not load this plan.")}
          </Typography>
        ) : (
          <div className="flex min-h-40 items-center justify-center">
            <Spinner />
          </div>
        )
      ) : (
        // Keyed and mounted only once the plan is loaded, so every field
        // (Selects included) starts with the plan's values instead of
        // receiving them through a later reset().
        <FounderPlanForm
          key={plan ? `${plan._id}-${plan.updatedAt ?? ""}` : "create"}
          mode={mode}
          plan={plan}
          availableNames={availableNames}
          programs={programsQuery.data ?? []}
          onDone={close}
        />
      )}
    </DrawerCommon>
  );
}

function FounderPlanForm({
  mode,
  plan,
  availableNames,
  programs,
  onDone,
}: {
  mode: "create" | "edit";
  plan?: FounderPlan;
  availableNames: FounderPlanName[];
  programs: SuccessCenterProgramOption[];
  onDone: () => void;
}) {
  const [createPlan, createState] = useCreateFounderPlanMutation();
  const [updatePlan, updateState] = useUpdateFounderPlanMutation();
  const busy = createState.isLoading || updateState.isLoading;

  const form = useForm<FounderPlanFormValues>({
    resolver: zodResolver(founderPlanFormSchema),
    defaultValues: plan
      ? toFormValues(plan)
      : { ...CREATE_DEFAULTS, name: availableNames[0] ?? "essential_100" },
  });

  const onSubmit = async (values: FounderPlanFormValues) => {
    try {
      if (mode === "create") {
        await createPlan({ name: values.name, ...toPayload(values) }).unwrap();
        toast.success("Founder plan created.");
      } else if (plan) {
        const saved = await updatePlan({
          id: plan._id,
          ...toPayload(values),
        }).unwrap();
        toast.success(
          saved.founderBenefitsVersion !== plan.founderBenefitsVersion
            ? `Founder plan updated. Its terms are now ${saved.founderBenefitsVersion}; earlier purchases keep ${plan.founderBenefitsVersion ?? "v1"}.`
            : "Founder plan updated.",
        );
      }
      onDone();
    } catch (error) {
      toast.error(
        getApiErrorMessage(
          error,
          mode === "create"
            ? "Could not create founder plan."
            : "Could not update founder plan.",
        ),
      );
    }
  };

  return (
    <FormCommon form={form} onSubmit={onSubmit} className="space-y-4">
      {mode === "create" ? (
        <Select
          control={form.control}
          name="name"
          label="Tier"
          required
          options={availableNames.map((name) => ({
            value: name,
            label: founderPlanNameLabel(name),
          }))}
          placeholder="Select tier"
        />
      ) : (
        <div className="space-y-1.5">
          <Typography variant="label">Tier</Typography>
          <Typography
            variant="body-sm"
            className="rounded-md border border-border-input bg-muted/40 px-3 py-2.5 font-medium text-ink-heading"
          >
            {plan ? founderPlanNameLabel(plan.name) : "—"}
          </Typography>
        </div>
      )}

      <Input
        control={form.control}
        name="price"
        label="One-time price"
        required
        type="number"
        min={0}
        step="any"
        placeholder="100"
      />
      <ProgramPickerField
        control={form.control}
        name="includedSuccessCenters"
        label="Included programs"
        required
        programs={programs}
        disabled={busy}
      />
      <InfoCallout>
        Eligible programs, funding caps, priority, BMIS planning level and
        major one-time eligibility are recorded on the plan for later phases.
        Phase 1 doesn't use them in calculations or checkout yet.
      </InfoCallout>
      <ProgramPickerField
        control={form.control}
        name="eligiblePrograms"
        label="Eligible programs"
        programs={programs}
        disabled={busy}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          control={form.control}
          name="fundingCapStandard"
          label="Standard funding cap"
          type="number"
          min={0}
          step="any"
          placeholder="Optional"
        />
        <Input
          control={form.control}
          name="fundingCapPremium"
          label="Premium funding cap"
          type="number"
          min={0}
          step="any"
          placeholder="Optional"
        />
      </div>
      <Select
        control={form.control}
        name="priorityLevel"
        label="Priority level"
        options={PRIORITY_OPTIONS}
      />
      <Select
        control={form.control}
        name="bmisPlanningLevel"
        label="BMIS planning level"
        options={BMIS_OPTIONS}
      />
      <Input
        control={form.control}
        name="founderBenefitsVersion"
        label="Benefits version"
        placeholder="v1"
        description="Moves to the next version automatically when the plan's terms change. Founders keep the version they bought under."
      />
      <Checkbox
        control={form.control}
        name="majorOneTimeProgramsEligible"
        label="Eligible for major one-time programs"
      />
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onDone} disabled={busy}>
          Cancel
        </Button>
        <GoldButton type="submit" disabled={busy || availableNames.length === 0}>
          {busy ? <ButtonSpinner className="size-4" /> : null}
          {mode === "create" ? "Create plan" : "Save changes"}
        </GoldButton>
      </div>
      {plan ? <TermsHistory entries={plan.versionHistory} /> : null}
    </FormCommon>
  );
}
