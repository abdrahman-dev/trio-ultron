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
        <div aria-hidden="true" className="h-9 w-44 rounded-md border border-edge bg-raised" />
        <div
          aria-hidden="true"
          className="h-4 w-72 max-w-full rounded-sm border border-edge bg-raised"
        />
      </div>
    );
  }

  if (status === "error") {
    return (
      <section
        role="alert"
        className="mx-auto max-w-md rounded-md border border-edge bg-raised p-6 text-center"
      >
        <CircleAlert aria-hidden="true" className="mx-auto text-danger" size={28} strokeWidth={1.65} />
        <h1 className="mt-3 font-heading text-2xl font-bold">We couldn&apos;t check your session</h1>
        <p className="mt-2 text-muted">Something went wrong. Try again in a moment.</p>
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
