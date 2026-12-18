import { ArrowLeft, KeyRound } from "lucide-react";
import { Link } from "react-router-dom";
import { ChangePasswordForm } from "../../features/auth/ChangePasswordForm";
import { useAuth } from "../../features/auth/AuthContext";

export function ChangePasswordPage() {
  const { user } = useAuth();
  const isForced = user?.mustChangePassword ?? false;

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">Change password</h1>
        <p className="page-lede">
          {isForced
            ? "Your account uses a temporary password. Choose a new password before continuing."
            : "Enter your current password, then choose a new one."}
        </p>
      </header>

      <div className="profile-layout">
        <div className="profile-main">
          <section className="panel" aria-labelledby="change-password-heading">
            <div className="panel-head">
              <h2 id="change-password-heading" className="panel-title">
                Security
              </h2>
              <KeyRound aria-hidden="true" size={20} strokeWidth={1.75} className="text-brand" />
            </div>
            <p className="panel-note">Choose a long passphrase you do not use anywhere else.</p>
            <div className="mt-5">
              <ChangePasswordForm />
            </div>
          </section>
        </div>

        <aside className="profile-side" aria-label="Password help">
          <section className="panel">
            <h2 className="panel-title">Good to know</h2>
            <p className="panel-note">
              Changing your password signs out your other sessions. You stay signed in here.
            </p>
            {isForced ? null : (
              <Link to="/profile" className="link-button mt-4">
                <ArrowLeft aria-hidden="true" size={16} strokeWidth={1.75} />
                Back to profile
              </Link>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
