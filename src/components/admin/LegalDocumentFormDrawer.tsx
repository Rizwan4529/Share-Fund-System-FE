import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { DrawerCommon } from "../common/DrawerCommon";
import { DatePicker, FormCommon, Input, Select } from "../common/FormCommon";
import { GoldButton } from "../common/GoldButton";
import { Spinner } from "../common/LoadingScreen";
import { ButtonSpinner } from "../common/LoadingStates";
import { RichTextField } from "../common/RichTextField";
import { Typography } from "../common/Typography";
import { Button } from "../ui/button";
import { getApiErrorMessage } from "../../lib/api/getApiErrorMessage";
import { sanitizeLegalHtml, toEditorHtml } from "../../lib/legal/html";
import {
  legalDocumentTypeLabel,
  legalDocumentTypeOptions,
} from "../../lib/legal/labels";
import {
  LEGAL_VERSION_STATE_LABELS,
  legalVersionStates,
} from "../../lib/legal/versions";
import {
  dateInputToIso,
  formatSettingDay,
  toDateInput,
} from "../../lib/settings/value";
import {
  legalDocumentFormSchema,
  type LegalDocumentFormValues,
} from "../../lib/schemas/legal";
import {
  useCreateLegalDocumentMutation,
  useListLegalDocumentVersionsQuery,
  usePublishLegalDocumentMutation,
  useUpdateLegalDocumentMutation,
} from "../../store/api/legalApi";
import {
  LEGAL_DOCUMENT_TYPES,
  type LegalDocument,
  type LegalDocumentType,
} from "../../types/auth";

type LegalDocumentFormDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  documentType: LegalDocumentType | null;
  existingTypes?: LegalDocumentType[];
};

const EMPTY_FORM = (
  documentType?: LegalDocumentType | null,
): LegalDocumentFormValues => ({
  documentType: documentType ?? "terms",
  title: "",
  content: "",
  effectiveDate: "",
});

export function LegalDocumentFormDrawer({
  open,
  onOpenChange,
  mode,
  documentType,
  existingTypes = [],
}: LegalDocumentFormDrawerProps) {
  const close = () => onOpenChange(false);
  const versionsQuery = useListLegalDocumentVersionsQuery(documentType ?? "terms", {
    skip: !open || mode !== "edit" || !documentType,
  });

  const versions = versionsQuery.data ?? [];
  const latest = versions[0];
  const loadingEdit = mode === "edit" && !latest;

  const createType =
    documentType && !existingTypes.includes(documentType)
      ? documentType
      : (LEGAL_DOCUMENT_TYPES.find((type) => !existingTypes.includes(type)) ??
        "terms");

  const title =
    mode === "create"
      ? "Add legal document"
      : `Edit ${legalDocumentTypeLabel(documentType ?? "terms")}`;

  return (
    <DrawerCommon
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description="Choose the document type, then write the wording in the rich editor. Saving a published document creates a new draft."
      className="sm:max-w-lg md:max-w-2xl"
    >
      {!open ? null : loadingEdit ? (
        versionsQuery.isError ? (
          <Typography variant="body-sm" className="text-destructive">
            {getApiErrorMessage(versionsQuery.error, "Could not load this document.")}
          </Typography>
        ) : (
          <div className="flex min-h-40 items-center justify-center">
            <Spinner />
          </div>
        )
      ) : (
        // Mounted only once the latest version is loaded and keyed by it, so
        // the editor and the type Select start with the saved content rather
        // than receiving it through a later reset().
        <LegalDocumentForm
          key={latest ? `${latest._id}-${latest.updatedAt ?? ""}` : `create-${createType}`}
          mode={mode}
          documentType={mode === "edit" ? documentType : createType}
          latest={latest}
          versions={versions}
          existingTypes={existingTypes}
          onClose={close}
        />
      )}
    </DrawerCommon>
  );
}

function LegalDocumentForm({
  mode,
  documentType,
  latest,
  versions,
  existingTypes,
  onClose,
}: {
  mode: "create" | "edit";
  documentType: LegalDocumentType | null;
  latest?: LegalDocument;
  versions: LegalDocument[];
  existingTypes: LegalDocumentType[];
  onClose: () => void;
}) {
  const [createDocument, createState] = useCreateLegalDocumentMutation();
  const [updateDocument, updateState] = useUpdateLegalDocumentMutation();
  const [publishDocument, publishState] = usePublishLegalDocumentMutation();

  const isDraft = latest?.status === "draft";
  const typeOptions = legalDocumentTypeOptions(existingTypes);
  const canCreateAny = typeOptions.some((option) => !option.disabled);
  const states = legalVersionStates(versions);

  const form = useForm<LegalDocumentFormValues>({
    resolver: zodResolver(legalDocumentFormSchema),
    defaultValues:
      mode === "edit" && documentType && latest
        ? {
            documentType,
            title: latest.title,
            content: toEditorHtml(latest.content),
            effectiveDate: isDraft ? "" : toDateInput(latest.effectiveDate),
          }
        : EMPTY_FORM(documentType),
  });

  const busy =
    createState.isLoading || updateState.isLoading || publishState.isLoading;
  const selectedType = form.watch("documentType");

  const onSave = async (values: LegalDocumentFormValues) => {
    const content = sanitizeLegalHtml(toEditorHtml(values.content));
    try {
      if (mode === "create") {
        await createDocument({
          documentType: values.documentType,
          title: values.title.trim(),
          content,
        }).unwrap();
        toast.success("Draft created. Publish it when the wording is final.");
        onClose();
        return;
      }
      if (!documentType) return;
      await updateDocument({
        documentType,
        title: values.title.trim(),
        content,
      }).unwrap();
      toast.success(
        latest?.status === "published"
          ? "New draft version created. Publish it to go live."
          : "Draft updated.",
      );
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not save document."));
    }
  };

  const onPublish = async () => {
    if (!documentType || !latest) return;
    const values = form.getValues();
    const content = sanitizeLegalHtml(toEditorHtml(values.content));
    try {
      let version = latest.version;
      if (
        values.title.trim() !== latest.title ||
        content !== latest.content
      ) {
        const saved = await updateDocument({
          documentType,
          title: values.title.trim(),
          content,
        }).unwrap();
        version = saved.version;
      }
      const effectiveDate = dateInputToIso(values.effectiveDate);
      const published = await publishDocument({
        documentType,
        version,
        effectiveDate,
      }).unwrap();
      const scheduled =
        published.effectiveDate &&
        new Date(published.effectiveDate).getTime() > Date.now();
      toast.success(
        scheduled
          ? `Published. It becomes the current version on ${formatSettingDay(published.effectiveDate)}; participants see the previous version until then.`
          : "Document published.",
      );
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not publish document."));
    }
  };

  if (mode === "create" && !canCreateAny) {
    return (
      <div className="space-y-4">
        <Typography variant="body-sm" color="muted">
          Every document type already has a version. Edit an existing
          document to create a new draft.
        </Typography>
        <div className="flex justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    );
  }

  return (
    <FormCommon form={form} onSubmit={onSave} className="space-y-4">
      <Select
        control={form.control}
        name="documentType"
        label="Document type"
        required
        disabled={mode === "edit"}
        placeholder="Select a document type"
        options={
          mode === "edit"
            ? [
                {
                  value: documentType ?? selectedType,
                  label: legalDocumentTypeLabel(documentType ?? selectedType),
                },
              ]
            : typeOptions
        }
      />
      <Input
        control={form.control}
        name="title"
        label="Title"
        required
        placeholder="Terms of Use"
      />
      <RichTextField
        control={form.control}
        name="content"
        label="Content"
        required
        placeholder="Write the legal document…"
      />
      {isDraft ? (
        <DatePicker
          control={form.control}
          name="effectiveDate"
          label="Effective date"
          description="Leave empty to publish now. A future date schedules this version: participants keep seeing the current one until that date."
          calendarYearsFuture={10}
        />
      ) : null}
      <div className="flex flex-wrap justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" variant="outline" disabled={busy}>
          {createState.isLoading || updateState.isLoading ? (
            <ButtonSpinner className="size-4" />
          ) : null}
          {mode === "create" ? "Create draft" : "Save draft"}
        </Button>
        {mode === "edit" && isDraft ? (
          <GoldButton type="button" disabled={busy} onClick={() => void onPublish()}>
            {publishState.isLoading ? <ButtonSpinner className="size-4" /> : null}
            Publish
          </GoldButton>
        ) : null}
      </div>
      {mode === "edit" && versions.length > 0 ? (
        <div className="space-y-3 border-t border-border pt-4">
          <Typography variant="label">Version history</Typography>
          <ol className="space-y-2">
            {versions.map((version) => {
              const state = states.get(version._id) ?? "draft";
              return (
                <li
                  key={version._id}
                  className="rounded-md border border-border bg-muted/30 px-3 py-2.5"
                >
                  <Typography variant="body-sm" className="font-medium text-ink-heading">
                    v{version.version} · {LEGAL_VERSION_STATE_LABELS[state]}
                  </Typography>
                  <Typography variant="caption" color="muted">
                    {version.title}
                    {version.status === "published" && version.effectiveDate
                      ? ` · ${state === "scheduled" ? "takes effect" : "effective"} ${formatSettingDay(version.effectiveDate)}`
                      : ""}
                  </Typography>
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}
    </FormCommon>
  );
}
