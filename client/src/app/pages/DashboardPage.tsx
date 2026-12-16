import { useAuth } from "../../features/auth/AuthContext";

export function DashboardPage() {
  const { user } = useAuth();

  return (
    <div>
      <h1 className="font-heading text-3xl font-bold">Dashboard</h1>
      {user ? (
        <p className="mt-2 text-muted">
          Signed in as {user.displayName} ({user.email}).
        </p>
      ) : null}
    </div>
  );
}
