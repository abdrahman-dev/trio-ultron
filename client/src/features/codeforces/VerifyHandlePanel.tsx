import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, ExternalLink } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { TextField } from "../../components/ui/TextField";
import { ApiError } from "../../services/api";
import { authKeys } from "../auth/authKeys";
import { useAuth } from "../auth/AuthContext";
import { issueChallenge, verifyHandle, type Challenge } from "./api";

function countdownLabel(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function verificationErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return "Your session expired. Log in again.";
    }

    if (error.status === 503) {
      return error.code === "CODEFORCES_UNAVAILABLE"
        ? "Codeforces is unreachable right now. Try again in a moment."
        : "Handle verification is not available right now.";
    }

    if (error.code === "HANDLE_UNAVAILABLE") {
      return "This Codeforces handle is linked to another Trio account.";
    }

    if (error.status === 409) {
      return error.message;
    }

    if (error.code === "VERIFICATION_FAILED") {
      return "We couldn't find your compile-error submission yet. Make sure you submitted a non-compiling solution to the challenge problem, then try again.";
    }

    if (error.status === 400) {
      return "Check the handle and try again.";
    }
  }

  return "Something went wrong. Try again.";
}

export function VerifyHandlePanel() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [handle, setHandle] = useState("");
  const [handleError, setHandleError] = useState<string | undefined>();
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);

  useEffect(() => {
    if (!challenge) {
      return;
    }

    const tick = () =>
      setRemainingMs(Math.max(0, new Date(challenge.expiresAt).getTime() - Date.now()));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [challenge]);

  const challengeMutation = useMutation({
    mutationFn: issueChallenge,
    onSuccess: (data) => {
      setChallenge(data);
      setError(null);
    },
    onError: (mutationError) => setError(verificationErrorMessage(mutationError)),
  });

  const verifyMutation = useMutation({
    mutationFn: verifyHandle,
    onSuccess: () => {
      setChallenge(null);
      setError(null);
      void queryClient.invalidateQueries({ queryKey: authKeys.me });
    },
    onError: (mutationError) => setError(verificationErrorMessage(mutationError)),
  });

  if (user?.cfVerified) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-edge bg-raised p-4">
        <CircleCheck aria-hidden="true" size={20} strokeWidth={1.65} className="text-success" />
        <div>
          <p className="font-semibold text-ink">Handle linked: {user.cfHandle}</p>
          <p className="text-sm text-muted">
            Your Codeforces handle is locked to this account.
          </p>
        </div>
      </div>
    );
  }

  const expired = challenge !== null && remainingMs === 0;
  const checking = verifyMutation.isPending;

  return (
    <div className="space-y-4">
      {error ? <FormAlert tone="error">{error}</FormAlert> : null}

      {challenge === null ? (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            const trimmed = handle.trim();

            if (!trimmed) {
              setHandleError("Handle is required");
              return;
            }

            setHandleError(undefined);
            challengeMutation.mutate(trimmed);
          }}
          className="space-y-4"
        >
          <TextField
            id="cf-handle"
            label="Codeforces handle"
            autoComplete="off"
            required
            value={handle}
            onChange={(event) => {
              setHandle(event.target.value);
              setHandleError(undefined);
            }}
            error={handleError}
            hint="We never ask for your Codeforces password."
          />
          <Button
            type="submit"
            disabled={challengeMutation.isPending}
            aria-busy={challengeMutation.isPending}
          >
            {challengeMutation.isPending ? "Preparing..." : "Get challenge"}
          </Button>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="rounded-md border border-edge bg-surface p-4">
            <p className="text-sm text-ink">
              Submit a deliberately non-compiling solution to this problem from your Codeforces
              account:
            </p>
            <a
              href={challenge.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 font-mono text-sm font-semibold text-brand hover:underline"
            >
              {challenge.contestId}
              {challenge.index}
              <ExternalLink aria-hidden="true" size={16} strokeWidth={1.65} />
            </a>
            <p className="text-sm text-muted">
              {expired
                ? "Time is up. If you submitted before it ended, you can check once more."
                : `Time left: ${countdownLabel(remainingMs)}`}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => verifyMutation.mutate()}
              disabled={checking}
              aria-busy={checking}
            >
              {checking ? "Checking..." : expired ? "Check once more" : "Check now"}
            </Button>
            <Button
              variant="ghost"
              onClick={() => challengeMutation.mutate(handle.trim())}
              disabled={challengeMutation.isPending || checking}
            >
              Start again
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
