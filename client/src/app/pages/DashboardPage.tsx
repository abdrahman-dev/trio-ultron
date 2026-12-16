import { Link, useLocation } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { FormAlert } from "../../components/ui/FormAlert";
import { useAuth } from "../../features/auth/AuthContext";
import { SyncIndicator } from "../../features/codeforces/SyncIndicator";

const SECONDARY_LINK_CLASS =
  "inline-flex min-h-[44px] items-center justify-center rounded-md border border-control-edge bg-surface px-3 py-1.5 text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-soft";

export function DashboardPage() {
  const { user } = useAuth();
  const location = useLocation();
  const passwordChanged =
    (location.state as { passwordChanged?: boolean } | null)?.passwordChanged ?? false;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-3xl font-bold">Dashboard</h1>
        <SyncIndicator />
      </div>
      {passwordChanged ? (
        <div className="mt-4 max-w-md">
          <FormAlert tone="success">Password updated.</FormAlert>
        </div>
      ) : null}
      {user && !user.cfVerified ? (
        <div className="mt-4 flex max-w-xl flex-wrap items-center gap-3 rounded-md border border-edge bg-raised p-4">
          <ShieldAlert aria-hidden="true" size={20} strokeWidth={1.65} className="text-warning" />
          <p className="flex-1 text-sm font-medium text-ink">
            Verify your Codeforces handle to unlock analytics.
          </p>
          <Link to="/codeforces" className={SECONDARY_LINK_CLASS}>
            Verify handle
          </Link>
        </div>
      ) : null}
      {user ? (
        <p className="mt-2 text-muted">
          Signed in as {user.displayName} ({user.email}).
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/analytics" className={SECONDARY_LINK_CLASS}>
          Analytics
        </Link>
        <Link to="/problems" className={SECONDARY_LINK_CLASS}>
          Problem Hub
        </Link>
        <Link to="/groups" className={SECONDARY_LINK_CLASS}>
          My groups
        </Link>
        <Link to="/team-builder" className={SECONDARY_LINK_CLASS}>
          Team Builder
        </Link>
        <Link to="/codeforces" className={SECONDARY_LINK_CLASS}>
          Codeforces account
        </Link>
        <Link to="/change-password" className={SECONDARY_LINK_CLASS}>
          Change password
        </Link>
      </div>
    </div>
  );
}
