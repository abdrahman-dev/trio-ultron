import { useState } from "react";
import type { InputHTMLAttributes, Ref } from "react";
import { Eye, EyeOff } from "lucide-react";

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  inputRef?: Ref<HTMLInputElement>;
}

export function TextField({
  id,
  label,
  error,
  hint,
  inputRef,
  type = "text",
  className = "",
  ...inputProps
}: TextFieldProps) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === "password";
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-semibold text-ink">
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          {...inputProps}
          id={id}
          ref={inputRef}
          type={isPassword ? (showPassword ? "text" : "password") : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`min-h-[44px] w-full rounded-lg border bg-surface px-3 py-2 text-[15px] text-ink transition-colors duration-150 ease-out placeholder:text-muted hover:border-brand disabled:cursor-not-allowed disabled:border-edge disabled:bg-raised disabled:text-muted ${
            error ? "border-danger" : "border-control-edge"
          } ${isPassword ? "pr-12" : ""}`}
        />
        {isPassword ? (
          <button
            type="button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((current) => !current)}
            className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-r-[10px] text-muted transition-colors duration-150 ease-out hover:text-ink"
          >
            {showPassword ? (
              <EyeOff aria-hidden="true" size={18} strokeWidth={1.65} />
            ) : (
              <Eye aria-hidden="true" size={18} strokeWidth={1.65} />
            )}
          </button>
        ) : null}
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
