import { Link } from "react-router-dom";
import { ChangePasswordForm } from "../../features/auth/ChangePasswordForm";
import { useAuth } from "../../features/auth/AuthContext";

export function ChangePasswordPage() {
  const { user } = useAuth();
  const isForced = user?.mustChangePassword ?? false;

  return (
    <div className="mx-auto w-full max-w-md">
      <h1 className="font-heading text-3xl font-bold">Change password</h1>
      <p className="mt-2 text-muted">
        {isForced
          ? "Your account uses a temporary password. Choose a new password before continuing."
          : "Enter your current password, then choose a new one."}
      </p>

      <div className="mt-6 rounded-md border border-edge bg-raised p-4 sm:p-6">
        <ChangePasswordForm />
      </div>

      {isForced ? null : (
        <p className="mt-6 text-sm text-muted">
          <Link
            to="/dashboard"
            className="font-semibold text-brand underline-offset-4 hover:underline"
          >
            Back to dashboard
          </Link>
        </p>
      )}
    </div>
  );
}
