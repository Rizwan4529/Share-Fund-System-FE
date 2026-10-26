import type {
  SettingCategory,
  SettingDataType,
  SettingUserRef,
} from "@/types/settings";

export function parseSettingValue(
  raw: string,
  dataType: SettingDataType,
): unknown {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error("Value is required");
  }

  if (dataType === "number" || dataType === "percentage") {
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      throw new Error("Value must be a number");
    }
    if (dataType === "percentage" && (parsed < 0 || parsed > 100)) {
      throw new Error("Percentage must be between 0 and 100");
    }
    return parsed;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error(
      dataType === "array"
        ? "Value must be valid JSON array"
        : "Value must be valid JSON object",
    );
  }

  if (dataType === "array" && !Array.isArray(parsed)) {
    throw new Error("Value must be an array");
  }
  if (
    dataType === "object" &&
    (typeof parsed !== "object" || parsed === null || Array.isArray(parsed))
  ) {
    throw new Error("Value must be an object");
  }

  return parsed;
}

export function formatSettingValue(value: unknown): string {
  if (typeof value === "number") return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function settingValueToInput(
  value: unknown,
  dataType: SettingDataType,
): string {
  if (dataType === "number" || dataType === "percentage") {
    return typeof value === "number" && Number.isFinite(value)
      ? String(value)
      : "";
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return "";
  }
}

export function toDateInput(value?: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * A picked "yyyy-mm-dd" as local midnight in ISO form. Sent as a bare date the
 * server reads it as midnight UTC, which is the previous evening for admins
 * west of UTC.
 */
export function dateInputToIso(value?: string): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return trimmed;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).toISOString();
}

export function optionalTrimmed(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function settingCategoryLabel(
  category: string,
  categories?: SettingCategory[],
): string {
  const match = categories?.find((item) => item.slug === category);
  if (match?.label) return match.label;
  return category
    .replace(/([A-Z])/g, " $1")
    .replace(/^./, (char) => char.toUpperCase())
    .trim();
}

export function slugFromLabel(label: string): string {
  const words = label
    .trim()
    .split(/[\s_-]+/)
    .map((word) => word.replace(/[^a-zA-Z0-9]/g, ""))
    .filter(Boolean);
  if (!words.length) return "";
  return words
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (index === 0) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join("");
}

/** "Quinn Admin" for a populated user, null for a bare id. */
export function settingActorName(
  user: SettingUserRef | undefined,
): string | null {
  if (!user || typeof user === "string") return null;
  return `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email || null;
}

/** True when a yyyy-mm-dd / ISO date is later than now. */
export function isFutureDate(value?: string): boolean {
  if (!value) return false;
  const time = new Date(value).getTime();
  return Number.isFinite(time) && time > Date.now();
}

/** Date only ("10/26/2026"), for table cells; the full time goes in a tooltip. */
export function formatSettingDay(value?: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString();
}

export function formatSettingDate(value?: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}
