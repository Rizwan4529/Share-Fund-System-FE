import {
  LEGAL_DOCUMENT_TYPES,
  type LegalDocument,
  type LegalDocumentType,
} from "@/types/auth";
import { legalVersionStates } from "./versions";

export type LegalDocumentRow = {
  documentType: LegalDocumentType;
  latest: LegalDocument | null;
  /** The version participants see now. */
  published: LegalDocument | null;
  /** A published version waiting for its effective date, if any. */
  scheduled: LegalDocument | null;
};

export function legalDocumentTypeLabel(type: string): string {
  return type
    .replaceAll("_", " ")
    .replace(/^./, (char) => char.toUpperCase());
}

export function legalDocumentTypeOptions(
  existingTypes: LegalDocumentType[] = [],
) {
  return LEGAL_DOCUMENT_TYPES.map((documentType) => ({
    value: documentType,
    label: existingTypes.includes(documentType)
      ? `${legalDocumentTypeLabel(documentType)} (already added)`
      : legalDocumentTypeLabel(documentType),
    disabled: existingTypes.includes(documentType),
  }));
}

export function summarizeLegalDocuments(
  documents: LegalDocument[],
): LegalDocumentRow[] {
  return LEGAL_DOCUMENT_TYPES.map((documentType) => {
    const versions = documents
      .filter((document) => document.documentType === documentType)
      .sort((a, b) => b.version - a.version);
    const states = legalVersionStates(versions);
    return {
      documentType,
      latest: versions[0] ?? null,
      published: versions.find((document) => states.get(document._id) === "current") ?? null,
      scheduled: versions.find((document) => states.get(document._id) === "scheduled") ?? null,
    };
  });
}
