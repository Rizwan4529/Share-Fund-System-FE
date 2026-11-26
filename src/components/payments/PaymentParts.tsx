import { Typography } from "@/components/common/Typography";
import { StatusChip } from "@/components/member/app";
import { formatPaymentAmount, formatPaymentDate } from "@/lib/payments/format";
import {
  PAYMENT_PURPOSE_LABELS,
  paymentStatusDisplay,
} from "@/lib/payments/labels";
import type { PaymentRecord } from "@/types/payments";

/** Canceled / expired / replaced / card declined, not just pending or failed. */
export function PaymentStatusChip({
  payment,
}: {
  payment: Parameters<typeof paymentStatusDisplay>[0];
}) {
  const { label, tone } = paymentStatusDisplay(payment);
  return <StatusChip tone={tone}>{label}</StatusChip>;
}

/** "none" / "under_review" from the API → "None" / "Under review". */
const readableStatus = (value: string) =>
  value ? value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, " ") : "—";

/** Label/value rows for a payment (success page + detail page). */
export function PaymentFacts({
  payment,
  showRefundFields = false,
}: {
  payment: PaymentRecord;
  showRefundFields?: boolean;
}) {
  const rows = [
    { label: "Purchase", value: payment.description ?? PAYMENT_PURPOSE_LABELS[payment.purpose] },
    { label: "Type", value: PAYMENT_PURPOSE_LABELS[payment.purpose] },
    { label: "Amount", value: formatPaymentAmount(payment) },
    { label: "Date", value: formatPaymentDate(payment.paymentDate ?? payment.createdAt) },
    ...(payment.failureReason ? [{ label: "Note", value: payment.failureReason }] : []),
    ...(payment.status === "pending" && payment.lastAttemptFailureReason
      ? [{ label: "Last attempt", value: `Declined: ${payment.lastAttemptFailureReason}` }]
      : []),
    ...(showRefundFields
      ? [
          { label: "Refund status", value: readableStatus(payment.refundStatus) },
          { label: "Dispute status", value: readableStatus(payment.disputeStatus) },
        ]
      : []),
  ];

  return (
    <dl className="divide-y divide-line rounded-lg border border-line">
      {rows.map((row) => (
        <div
          key={row.label}
          className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:justify-between sm:gap-6"
        >
          <Typography as="dt" variant="body-sm" color="muted">
            {row.label}
          </Typography>
          <Typography
            as="dd"
            variant="body-sm"
            className="font-semibold break-all text-ink-heading sm:text-right"
          >
            {row.value}
          </Typography>
        </div>
      ))}
    </dl>
  );
}
