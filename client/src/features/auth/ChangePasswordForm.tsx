import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { TextField } from "../../components/ui/TextField";
import { ApiError } from "../../services/api";
import { changePassword } from "./api";
import { authKeys } from "./authKeys";
import { changePasswordErrorMessage } from "./authErrorMessage";
import {
  validateChangePassword,
  type ChangePasswordErrors,
} from "./validation";

export function ChangePasswordForm() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const currentPasswordRef = useRef<HTMLInputElement>(null);
  const newPasswordRef = useRef<HTMLInputElement>(null);
  const confirmPasswordRef = useRef<HTMLInputElement>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<ChangePasswordErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const changePasswordMutation = useMutation({
    mutationFn: changePassword,
    onSuccess: (user) => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      queryClient.setQueryData(authKeys.me, user);
      navigate("/dashboard", { replace: true, state: { passwordChanged: true } });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "CURRENT_PASSWORD_INCORRECT") {
        setErrors((current) => ({
          ...current,
          currentPassword: "Current password is incorrect.",
        }));
        currentPasswordRef.current?.focus();
        return;
      }

      setFormError(changePasswordErrorMessage(error));
    },
  });

  function clearFieldError(field: keyof ChangePasswordErrors): void {
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();

    const nextErrors = validateChangePassword({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    setErrors(nextErrors);
    setFormError(null);

    const firstInvalid = (
      ["currentPassword", "newPassword", "confirmPassword"] as const
    ).find((field) => nextErrors[field]);

    if (firstInvalid) {
      const fieldRef =
        firstInvalid === "currentPassword"
          ? currentPasswordRef
          : firstInvalid === "newPassword"
            ? newPasswordRef
            : confirmPasswordRef;
      fieldRef.current?.focus();
      return;
    }

    changePasswordMutation.mutate({ currentPassword, newPassword });
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}

      <TextField
        id="change-current-password"
        label="Current password"
        type="password"
        autoComplete="current-password"
        required
        value={currentPassword}
        onChange={(event) => {
          setCurrentPassword(event.target.value);
          clearFieldError("currentPassword");
        }}
        error={errors.currentPassword}
        inputRef={currentPasswordRef}
      />

      <TextField
        id="change-new-password"
        label="New password"
        type="password"
        autoComplete="new-password"
        required
        value={newPassword}
        onChange={(event) => {
          setNewPassword(event.target.value);
          clearFieldError("newPassword");
          clearFieldError("confirmPassword");
        }}
        error={errors.newPassword}
        hint="At least 15 characters. A passphrase works well."
        inputRef={newPasswordRef}
      />

      <TextField
        id="change-confirm-password"
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        required
        value={confirmPassword}
        onChange={(event) => {
          setConfirmPassword(event.target.value);
          clearFieldError("confirmPassword");
        }}
        error={errors.confirmPassword}
        inputRef={confirmPasswordRef}
      />

      <Button
        type="submit"
        fullWidth
        disabled={changePasswordMutation.isPending}
        aria-busy={changePasswordMutation.isPending}
      >
        {changePasswordMutation.isPending ? "Updating password..." : "Update password"}
      </Button>
    </form>
  );
}
