import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Pencil, Plus, Power, PowerOff } from "lucide-react";
import { toast } from "sonner";

import { AdminGhostButton } from "@/components/admin/AdminGhostButton";
import { AdminStatusPill } from "@/components/admin/AdminStatusPill";
import { AdminTableIconAction } from "@/components/admin/AdminTableIconAction";
import { DialogCommon } from "@/components/common/DialogCommon";
import { DrawerCommon } from "@/components/common/DrawerCommon";
import {
  Checkbox,
  FormCommon,
  Input,
  Textarea,
} from "@/components/common/FormCommon";
import { GoldButton } from "@/components/common/GoldButton";
import { Spinner } from "@/components/common/LoadingScreen";
import { ButtonSpinner } from "@/components/common/LoadingStates";
import { Typography } from "@/components/common/Typography";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/api/getApiErrorMessage";
import { formatPlanPrice, programCountLabel } from "@/lib/founder-plans/labels";
import {
  fundingAccessPlanFormSchema,
  type FundingAccessPlanFormValues,
} from "@/lib/schemas/fundingAccess";
import { optionalTrimmed } from "@/lib/settings/value";
import {
  useGetSettingByKeyQuery,
  useUpdateSettingMutation,
} from "@/store/api/settingsApi";
import type { FundingAccessPlanConfig } from "@/types/settings";

const PLANS_KEY = "pricing.fundingAccessPlans";
const CURRENCY_KEY = "pricing.currency";

const isActive = (plan: FundingAccessPlanConfig) => plan.active !== false;

function readPlans(value: unknown): FundingAccessPlanConfig[] {
  return Array.isArray(value) ? (value as FundingAccessPlanConfig[]) : [];
}

/**
 * Funding Access plans live in the `pricing.fundingAccessPlans` setting. This
 * card edits them one plan at a time and saves the whole list back through
 * the settings API, so every change is versioned and audited like any setting.
 */
export function FundingAccessPlansCard() {
  const plansQuery = useGetSettingByKeyQuery(PLANS_KEY);
  const currencyQuery = useGetSettingByKeyQuery(CURRENCY_KEY);
  const [updateSetting, updateState] = useUpdateSettingMutation();
  const plans = readPlans(plansQuery.data?.value);
  const currency = (currencyQuery.data?.value as { code?: string } | undefined)?.code;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [toggling, setToggling] = useState<FundingAccessPlanConfig | null>(null);

  const savePlans = async (next: FundingAccessPlanConfig[], reason?: string) => {
    await updateSetting({ key: PLANS_KEY, value: next, reason }).unwrap();
  };

  const confirmToggle = async () => {
    if (!toggling) return;
    const activate = !isActive(toggling);
    try {
      await savePlans(
        plans.map((plan) =>
          plan.key === toggling.key ? { ...plan, active: activate } : plan,
        ),
        `${activate ? "Activated" : "Deactivated"} ${toggling.label}`,
      );
      toast.success(
        activate
          ? `${toggling.label} is on sale again.`
          : `${toggling.label} is no longer offered to participants.`,
      );
      setToggling(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not update plan availability."));
    }
  };

  const openEdit = (key: string | null) => {
    setEditingKey(key);
    setDrawerOpen(true);
  };

  return (
    <div className="mb-4 rounded-lg border border-border bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div>
          <Typography variant="label">Funding Access plans</Typography>
          <Typography variant="body-sm" color="muted">
            Price, programs included and availability. Changes are versioned
            and audited in Settings → Pricing.
          </Typography>
        </div>
        <AdminGhostButton
          type="button"
          className="gap-1.5"
          onClick={() => openEdit(null)}
          disabled={!plansQuery.data}
        >
          <Plus className="size-4" />
          Add plan
        </AdminGhostButton>
      </div>

      {plansQuery.isLoading ? (
        <div className="flex min-h-20 items-center justify-center">
          <Spinner />
        </div>
      ) : plansQuery.isError ? (
        <Typography variant="body-sm" className="px-4 py-3 text-destructive">
          {getApiErrorMessage(plansQuery.error, "Could not load Funding Access plans.")}
        </Typography>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-soft">
                <th className="px-4 py-2 font-semibold">Plan</th>
                <th className="px-4 py-2 font-semibold">Price</th>
                <th className="px-4 py-2 font-semibold">Includes</th>
                <th className="px-4 py-2 font-semibold">Availability</th>
                <th className="px-4 py-2 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {plans.map((plan) => (
                <tr key={plan.key} className="border-t border-border">
                  <td className="px-4 py-2.5">
                    <span className="font-semibold text-ink-heading">{plan.label}</span>
                    <span className="block text-xs text-muted-soft">{plan.key}</span>
                  </td>
                  <td className="px-4 py-2.5">{formatPlanPrice(plan.price, currency)}</td>
                  <td className="px-4 py-2.5">{programCountLabel(plan.programAllowance)}</td>
                  <td className="px-4 py-2.5">
                    <AdminStatusPill status={isActive(plan) ? "active" : "inactive"} />
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex justify-end gap-1">
                      <AdminTableIconAction
                        label="Edit"
                        icon={Pencil}
                        tone="info"
                        onClick={() => openEdit(plan.key)}
                      />
                      <AdminTableIconAction
                        label={isActive(plan) ? "Deactivate" : "Activate"}
                        icon={isActive(plan) ? PowerOff : Power}
                        tone={isActive(plan) ? "danger" : "success"}
                        onClick={() => setToggling(plan)}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <FundingAccessPlanDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        plans={plans}
        editingKey={editingKey}
        onSave={savePlans}
      />

      <DialogCommon
        open={Boolean(toggling)}
        onOpenChange={(open) => {
          if (!open) setToggling(null);
        }}
        title={
          toggling && isActive(toggling)
            ? `Stop selling ${toggling.label}?`
            : `Put ${toggling?.label ?? "this plan"} back on sale?`
        }
        description={
          toggling && isActive(toggling)
            ? "Participants will no longer see this plan or be able to buy it. Existing purchases are not affected. The change is versioned and audited."
            : "Participants will see this plan again and can buy it at its current price."
        }
        confirmLabel={toggling && isActive(toggling) ? "Deactivate plan" : "Activate plan"}
        confirmVariant={toggling && isActive(toggling) ? "destructive" : "gold"}
        confirmLoading={updateState.isLoading}
        onConfirm={confirmToggle}
      />
    </div>
  );
}

function FundingAccessPlanDrawer({
  open,
  onOpenChange,
  plans,
  editingKey,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plans: FundingAccessPlanConfig[];
  editingKey: string | null;
  onSave: (next: FundingAccessPlanConfig[], reason?: string) => Promise<void>;
}) {
  const editing = plans.find((plan) => plan.key === editingKey);
  return (
    <DrawerCommon
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? `Edit ${editing.label}` : "Add Funding Access plan"}
      description="The price and programs included apply to new purchases. Existing purchases keep the allowance they were bought with."
    >
      {open ? (
        <FundingAccessPlanForm
          key={editingKey ?? "create"}
          plans={plans}
          editing={editing}
          onSave={onSave}
          onDone={() => onOpenChange(false)}
        />
      ) : null}
    </DrawerCommon>
  );
}

function FundingAccessPlanForm({
  plans,
  editing,
  onSave,
  onDone,
}: {
  plans: FundingAccessPlanConfig[];
  editing?: FundingAccessPlanConfig;
  onSave: (next: FundingAccessPlanConfig[], reason?: string) => Promise<void>;
  onDone: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const form = useForm<FundingAccessPlanFormValues>({
    resolver: zodResolver(fundingAccessPlanFormSchema),
    defaultValues: editing
      ? {
          key: editing.key,
          label: editing.label,
          price: String(editing.price),
          programAllowance: String(editing.programAllowance),
          active: isActive(editing),
          reason: "",
        }
      : { key: "", label: "", price: "", programAllowance: "1", active: true, reason: "" },
  });

  const onSubmit = async (values: FundingAccessPlanFormValues) => {
    if (!editing && plans.some((plan) => plan.key === values.key)) {
      form.setError("key", { message: "Another plan already uses this key" });
      return;
    }
    const plan: FundingAccessPlanConfig = {
      key: values.key.trim(),
      label: values.label.trim(),
      price: Number(values.price),
      programAllowance: Number(values.programAllowance),
      active: values.active,
    };
    const next = editing
      ? plans.map((item) => (item.key === editing.key ? plan : item))
      : [...plans, plan];
    setSaving(true);
    try {
      await onSave(
        next,
        optionalTrimmed(values.reason) ?? `${editing ? "Edited" : "Added"} ${plan.label}`,
      );
      toast.success(editing ? "Funding Access plan updated." : "Funding Access plan added.");
      onDone();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not save the plan."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormCommon form={form} onSubmit={onSubmit} className="space-y-4">
      <Input
        control={form.control}
        name="key"
        label="Key"
        required
        disabled={Boolean(editing)}
        placeholder="funding_access_single"
        description={
          editing
            ? "The key identifies the plan at checkout and can't be changed."
            : "A stable id used at checkout. Lowercase letters, numbers and underscores."
        }
      />
      <Input
        control={form.control}
        name="label"
        label="Label"
        required
        placeholder="Funding Access - 1 Category"
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          control={form.control}
          name="price"
          label="One-time price"
          required
          type="number"
          min={0}
          step="any"
          placeholder="50"
        />
        <Input
          control={form.control}
          name="programAllowance"
          label="Programs included"
          required
          type="number"
          min={1}
          step={1}
          placeholder="1"
        />
      </div>
      <Checkbox
        control={form.control}
        name="active"
        label="On sale (participants can see and buy this plan)"
      />
      <Textarea
        control={form.control}
        name="reason"
        label="Reason"
        rows={2}
        placeholder="Why is this changing? Shown in the version history and audit log."
      />
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onDone} disabled={saving}>
          Cancel
        </Button>
        <GoldButton type="submit" disabled={saving}>
          {saving ? <ButtonSpinner className="size-4" /> : null}
          {editing ? "Save changes" : "Add plan"}
        </GoldButton>
      </div>
    </FormCommon>
  );
}
