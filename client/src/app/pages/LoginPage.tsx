import { Link } from "react-router-dom";
import { LoginForm } from "../../features/auth/LoginForm";
import { PRODUCT_NAME } from "../../lib/product";

export function LoginPage() {
  return (
    <div className="mx-auto w-full max-w-md">
      <h1 className="font-heading text-3xl font-bold">Log in</h1>
      <p className="mt-2 text-muted">Welcome back. Log in to continue to {PRODUCT_NAME}.</p>

      <div className="mt-6 rounded-md border border-edge bg-raised p-4 sm:p-6">
        <LoginForm />
      </div>

      <p className="mt-6 text-sm text-muted">
        New to {PRODUCT_NAME}?{" "}
        <Link to="/register" className="font-semibold text-brand underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
