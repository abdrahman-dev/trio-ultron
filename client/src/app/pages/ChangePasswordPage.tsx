import { Link } from "react-router-dom";
import { AuthShell } from "../../components/layout/AuthShell";
import { ChangePasswordForm } from "../../features/auth/ChangePasswordForm";
import { useAuth } from "../../features/auth/AuthContext";

export function ChangePasswordPage() {
  const { user } = useAuth();
  const isForced = user?.mustChangePassword ?? false;

  return (
    <AuthShell
      title="Change password"
      description={
        isForced
          ? "Your account uses a temporary password. Choose a new password before continuing."
          : "Enter your current password, then choose a new one."
      }
      footer={isForced ? undefined : <Link to="/profile">Back to profile</Link>}
    >
      <ChangePasswordForm />
    </AuthShell>
  );
}
