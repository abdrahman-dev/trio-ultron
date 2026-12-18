import { CircleAlert } from "lucide-react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { useAuth } from "./AuthContext";

export function RequireAuth() {
  const { status, user, refetch } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return (
      <div role="status" aria-live="polite" className="space-y-4">
        <span className="sr-only">Checking your session</span>
        <div aria-hidden="true" className="skeleton h-9 w-44" />
        <div aria-hidden="true" className="skeleton h-4 w-72 max-w-full" />
      </div>
    );
  }

  if (status === "error") {
    return (
      <section role="alert" className="panel mx-auto max-w-md text-center">
        <span className="empty-state-icon mx-auto">
          <CircleAlert aria-hidden="true" className="text-danger" size={24} strokeWidth={1.65} />
        </span>
        <h1 className="mt-4 font-heading text-2xl font-extrabold tracking-[-0.03em]">
          We couldn&apos;t check your session
        </h1>
        <p className="mt-2 text-sm text-muted">Something went wrong. Try again in a moment.</p>
        <Button className="mt-4" onClick={refetch}>
          Try again
        </Button>
      </section>
    );
  }

  if (status === "unauthenticated") {
    return <Navigate to="/login" replace />;
  }

  if (user?.mustChangePassword && location.pathname !== "/change-password") {
    return <Navigate to="/change-password" replace />;
  }

  return <Outlet />;
}
