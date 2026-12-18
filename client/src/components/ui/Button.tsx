import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "border-brand bg-brand text-on-brand shadow-[0_1px_2px_rgba(15,23,42,0.08)] hover:border-brand-hover hover:bg-brand-hover",
  secondary: "border-edge bg-surface text-ink hover:border-[var(--blue-edge)] hover:bg-soft",
  ghost: "border-transparent bg-transparent text-brand hover:bg-soft",
  danger:
    "border-danger bg-danger text-on-danger hover:border-danger-hover hover:bg-danger-hover",
};

export function Button({
  variant = "primary",
  fullWidth = false,
  className = "",
  type = "button",
  ...buttonProps
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg border px-3.5 py-2 text-[13.5px] font-bold transition-colors duration-150 ease-out hover:cursor-pointer disabled:cursor-not-allowed disabled:border-edge disabled:bg-raised disabled:text-muted ${VARIANT_CLASSES[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...buttonProps}
    />
  );
}
