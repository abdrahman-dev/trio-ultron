import { Link, useLocation } from "react-router-dom";
import { FormAlert } from "../../components/ui/FormAlert";
import { useAuth } from "../../features/auth/AuthContext";

const SECONDARY_LINK_CLASS =
  "inline-flex min-h-[44px] items-center justify-center rounded-md border border-control-edge bg-surface px-3 py-1.5 text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-soft";

export function DashboardPage() {
  const { user } = useAuth();
  const location = useLocation();
  const passwordChanged =
    (location.state as { passwordChanged?: boolean } | null)?.passwordChanged ?? false;

  return (
    <div>
      <h1 className="font-heading text-3xl font-bold">Dashboard</h1>
      {passwordChanged ? (
        <div className="mt-4 max-w-md">
          <FormAlert tone="success">Password updated.</FormAlert>
        </div>
      ) : null}
      {user ? (
        <p className="mt-2 text-muted">
          Signed in as {user.displayName} ({user.email}).
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/groups" className={SECONDARY_LINK_CLASS}>
          My groups
        </Link>
        <Link to="/change-password" className={SECONDARY_LINK_CLASS}>
          Change password
        </Link>
      </div>
    </div>
  );
}
