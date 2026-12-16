import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "border-brand bg-brand text-on-brand hover:border-brand-hover hover:bg-brand-hover",
  secondary: "border-control-edge bg-surface text-ink hover:bg-soft",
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
      className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-semibold transition-colors duration-150 ease-out hover:cursor-pointer disabled:cursor-not-allowed disabled:border-edge disabled:bg-raised disabled:text-muted ${VARIANT_CLASSES[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...buttonProps}
    />
  );
}
