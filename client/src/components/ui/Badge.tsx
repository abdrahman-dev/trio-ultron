import type { ReactNode } from "react";

export type BadgeTone = "success" | "danger" | "warning" | "info" | "neutral" | "brand";

const TONE_CLASSES: Record<BadgeTone, string> = {
  success: "bg-success-bg text-success",
  danger: "bg-raised text-danger",
  warning: "bg-raised text-warning",
  info: "bg-raised text-info",
  neutral: "bg-raised text-neutral-500",
  brand: "bg-soft text-brand",
};

interface BadgeProps {
  tone?: BadgeTone;
  icon?: ReactNode;
  children: ReactNode;
}

export function Badge({ tone = "neutral", icon, children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-pill px-2.5 py-1 text-[11.5px] font-bold leading-none tracking-[0.01em] ${TONE_CLASSES[tone]}`}
    >
      {icon}
      {children}
    </span>
  );
}
