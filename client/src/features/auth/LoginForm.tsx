import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { TextField } from "../../components/ui/TextField";
import { loginUser } from "./api";
import { authKeys } from "./authKeys";
import { authErrorMessage } from "./authErrorMessage";
import { normalizeEmail, validateLogin, type LoginErrors } from "./validation";

export function LoginForm() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<LoginErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const loginMutation = useMutation({
    mutationFn: loginUser,
    onSuccess: (user) => {
      queryClient.setQueryData(authKeys.me, user);
      navigate("/dashboard", { replace: true });
    },
    onError: (error) => {
      setFormError(authErrorMessage(error, "Unable to log in. Try again."));
    },
  });

  function clearFieldError(field: keyof LoginErrors): void {
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();

    const nextErrors = validateLogin({ email, password });
    setErrors(nextErrors);
    setFormError(null);

    const firstInvalid = (["email", "password"] as const).find((field) => nextErrors[field]);

    if (firstInvalid) {
      const fieldRef = firstInvalid === "email" ? emailRef : passwordRef;
      fieldRef.current?.focus();
      return;
    }

    loginMutation.mutate({ email: normalizeEmail(email), password });
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      {formError ? <FormAlert tone="error">{formError}</FormAlert> : null}

      <TextField
        id="login-email"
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
        id="login-password"
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        value={password}
        onChange={(event) => {
          setPassword(event.target.value);
          clearFieldError("password");
        }}
        error={errors.password}
        inputRef={passwordRef}
      />

      <Button
        type="submit"
        fullWidth
        disabled={loginMutation.isPending}
        aria-busy={loginMutation.isPending}
      >
        {loginMutation.isPending ? "Logging in..." : "Log in"}
      </Button>
    </form>
  );
}
