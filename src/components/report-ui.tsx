import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

// Shared formatting and panels keep individual report sections small and consistent.
export const formatNumber = (value: number | null) =>
  value === null
    ? "Unavailable"
    : new Intl.NumberFormat("en", {
        notation: "compact",
        maximumFractionDigits: 1,
      }).format(value);
export const formatDate = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(value))
    : "Not available";
export const formatHours = (value: number | null) =>
  value === null
    ? "Not available"
    : value < 24
      ? `${value}h`
      : `${(value / 24).toFixed(1)}d`;

export function Panel({
  title,
  eyebrow,
  description,
  children,
  className = "",
  id,
}: {
  title: string;
  eyebrow: string;
  description?: string;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={`report-panel ${className}`}>
      <div className="panel-heading">
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        {description && <p className="panel-description">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export function Stat({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
}) {
  return (
    <div className="stat">
      <div className="stat-label">
        <span>{label}</span>
        <Icon size={17} aria-hidden="true" />
      </div>
      <p className="stat-value">{value}</p>
      <p className="stat-detail">{detail}</p>
    </div>
  );
}

export function EmptySection({
  available,
  message,
  empty,
}: {
  available: boolean;
  message: string | null;
  empty: string;
}) {
  return (
    <p className="empty-state">
      {available
        ? empty
        : (message ?? "This section is temporarily unavailable.")}
    </p>
  );
}
