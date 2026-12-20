import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, RefreshCw, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { formatRelativeTime } from "../../lib/format";
import { useAuth } from "../auth/AuthContext";
import { getSyncStatus, startSync } from "./api";
import { codeforcesKeys } from "./codeforcesKeys";

function syncErrorMessage(errorCode: string | null): string | null {
  if (!errorCode) {
    return null;
  }

  if (errorCode === "ACCOUNT_MISMATCH") {
    return "We could not confirm this Codeforces account. Contact the developer.";
  }

  if (errorCode === "CODEFORCES_UNAVAILABLE") {
    return "Codeforces is unreachable right now. Try again later.";
  }

  return "Sync failed. Try again.";
}

interface SyncIndicatorProps {
  focusVerification?: boolean;
  showAction?: boolean;
}

export function SyncIndicator({ focusVerification = false, showAction = true }: SyncIndicatorProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const statusQuery = useQuery({
    queryKey: codeforcesKeys.syncStatus,
    queryFn: getSyncStatus,
    enabled: user?.cfVerified ?? false,
    refetchInterval: (query) => {
      const data = query.state.data;

      if (!data) {
        return false;
      }

      if (data.status === "QUEUED" || data.status === "RUNNING") {
        return 3000;
      }

      return data.retryAfterSeconds > 0 ? 5000 : false;
    },
  });

  const syncMutation = useMutation({
    mutationFn: startSync,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: codeforcesKeys.syncStatus });
    },
  });

  if (!user?.cfVerified) {
    const message = focusVerification
      ? "Import your results once your handle is verified."
      : "Verify your handle to enable sync.";

    return (
      <div
        className={`cf-sync-locked${focusVerification ? "" : " cf-sync-locked-compact"}${
          showAction ? "" : " cf-sync-locked-status"
        }`}
      >
        {focusVerification ? (
          <>
            <p className="text-sm text-muted">{message}</p>
            <Button variant="secondary" disabled>
              <RefreshCw aria-hidden="true" size={16} strokeWidth={1.65} />
              Sync now
            </Button>
            <p className="text-xs text-muted">Sync is available after your handle is verified.</p>
          </>
        ) : (
          <>
            <span className="cf-sync-locked-icon" aria-hidden="true">
              <ShieldAlert size={19} strokeWidth={1.75} />
            </span>
            <div className="cf-sync-locked-copy">
              <strong>Codeforces sync</strong>
              <p>{message}</p>
            </div>
            {showAction ? (
              <Link to="/codeforces" className="cf-sync-locked-action">
                Connect Codeforces
                <ArrowRight aria-hidden="true" size={15} strokeWidth={1.75} />
              </Link>
            ) : null}
          </>
        )}
      </div>
    );
  }

  const data = statusQuery.data;
  const busy = syncMutation.isPending || data?.status === "QUEUED" || data?.status === "RUNNING";
  const cooldown = data?.retryAfterSeconds ?? 0;
  const failureMessage = syncErrorMessage(data?.errorCode ?? null);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-sm text-muted">
        Last synced: {formatRelativeTime(data?.lastSyncedAt ?? null)}
      </span>
      <Button
        variant="secondary"
        onClick={() => syncMutation.mutate()}
        disabled={busy || cooldown > 0 || statusQuery.isPending}
        aria-busy={busy}
      >
        <RefreshCw
          aria-hidden="true"
          size={16}
          strokeWidth={1.65}
          className={busy ? "animate-spin" : undefined}
        />
        {busy ? "Syncing" : cooldown > 0 ? `Available in ${cooldown}s` : "Sync now"}
      </Button>
      {failureMessage ? (
        <span role="alert" className="text-sm font-medium text-danger">
          {failureMessage}
        </span>
      ) : null}
    </div>
  );
}
