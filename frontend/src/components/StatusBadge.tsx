import type { DriverApprovalStatus, PaymentStatus, RideStatus } from "../types";

export function RideStatusBadge({ status }: { status: RideStatus }) {
  const map: Record<RideStatus, { label: string; cls: string }> = {
    REQUESTED: { label: "Finding Captain", cls: "qr-badge-yellow" },
    ACCEPTED: { label: "Captain Assigned", cls: "qr-badge-blue" },
    DRIVER_ARRIVING: { label: "Captain Arriving", cls: "qr-badge-blue" },
    IN_PROGRESS: { label: "Ride In Progress", cls: "qr-badge-green" },
    COMPLETED: { label: "Completed", cls: "qr-badge-green" },
    CANCELLED: { label: "Cancelled", cls: "qr-badge-red" },
  };
  const cfg = map[status] || { label: status, cls: "qr-badge-gray" };
  return <span className={`qr-badge ${cfg.cls}`}>{cfg.label}</span>;
}

export function ApprovalBadge({ status }: { status: DriverApprovalStatus }) {
  const map: Record<DriverApprovalStatus, string> = {
    APPROVED: "qr-badge-green",
    PENDING: "qr-badge-yellow",
    REJECTED: "qr-badge-red",
  };
  return <span className={`qr-badge ${map[status]}`}>{status}</span>;
}

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  return (
    <span className={`qr-badge ${status === "PAID" ? "qr-badge-green" : "qr-badge-yellow"}`}>
      {status}
    </span>
  );
}
