import { SearchX } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../features/auth/AuthContext";

export function NotFoundPage() {
  const { user } = useAuth();

  return (
    <div className="empty-state mx-auto max-w-2xl">
      <span className="empty-state-icon">
        <SearchX aria-hidden="true" size={24} strokeWidth={1.65} />
      </span>
      <p className="mt-3 font-mono text-sm font-semibold text-brand">404</p>
      <p className="empty-state-title">This page isn't available</p>
      <p className="empty-state-text">
        It may have been moved, or you don't have access to it.
      </p>
      <div className="empty-state-action flex flex-wrap justify-center gap-2">
        <Link to="/" className="link-button">
          Back to home
        </Link>
        <Link
          to={user ? "/dashboard" : "/login"}
          className="link-button link-button-primary"
        >
          {user ? "Open dashboard" : "Log in"}
        </Link>
      </div>
    </div>
  );
}
