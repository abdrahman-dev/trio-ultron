import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { TextField } from "../../components/ui/TextField";
import { registerUser } from "./api";
import { authErrorMessage } from "./authErrorMessage";
import {
  DISPLAY_NAME_MAX_LENGTH,
  normalizeEmail,
  validateRegistration,
  type RegisterErrors,
} from "./validation";

export function RegisterForm() {
  const navigate = useNavigate();
  const displayNameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const registerMutation = useMutation({
    mutationFn: registerUser,
    onSuccess: () => {
      setPassword("");
    },
    onError: (error) => {
      setFormError(authErrorMessage(error, "Unable to create your account. Try again."));
    },
  });

  function clearFieldError(field: keyof RegisterErrors): void {
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();

    const nextErrors = validateRegistration({ displayName, email, password });
    setErrors(nextErrors);
    setFormError(null);

    const firstInvalid = (["displayName", "email", "password"] as const).find(
      (field) => nextErrors[field],
    );

    if (firstInvalid) {
      const fieldRef =
        firstInvalid === "displayName"
          ? displayNameRef
          : firstInvalid === "email"
            ? emailRef
            : passwordRef;
      fieldRef.current?.focus();
      return;
    }

    registerMutation.mutate({
      displayName: displayName.trim(),
      email: normalizeEmail(email),
      password,
    });
  }

  if (registerMutation.data) {
    return (
      <div className="space-y-4">
        <FormAlert tone="success">{registerMutation.data.message}</FormAlert>
        <Button fullWidth onClick={() => navigate("/login")}>
          Continue to log in
        </Button>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}

      <TextField
        id="register-display-name"
        label="Display name"
        autoComplete="name"
        maxLength={DISPLAY_NAME_MAX_LENGTH}
        required
        value={displayName}
        onChange={(event) => {
          setDisplayName(event.target.value);
          clearFieldError("displayName");
        }}
        error={errors.displayName}
        inputRef={displayNameRef}
      />

      <TextField
        id="register-email"
        label="Email"
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        required
        value={email}
        onChange={(event) => {
          setEmail(event.target.value);
          clearFieldError("email");
        }}
        error={errors.email}
        inputRef={emailRef}
      />

      <TextField
        id="register-password"
        label="Password"
        type="password"
        autoComplete="new-password"
        required
        value={password}
        onChange={(event) => {
          setPassword(event.target.value);
          clearFieldError("password");
        }}
        error={errors.password}
        hint="At least 15 characters. A passphrase works well."
        inputRef={passwordRef}
      />

      <Button
        type="submit"
        fullWidth
        disabled={registerMutation.isPending}
        aria-busy={registerMutation.isPending}
      >
        {registerMutation.isPending ? "Creating account..." : "Create account"}
      </Button>
    </form>
  );
}
