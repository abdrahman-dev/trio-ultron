import { Link } from "react-router-dom";
import { RegisterForm } from "../../features/auth/RegisterForm";
import { PRODUCT_NAME } from "../../lib/product";

export function RegisterPage() {
  return (
    <div className="mx-auto w-full max-w-md">
      <h1 className="font-heading text-3xl font-bold">Create account</h1>
      <p className="mt-2 text-muted">
        Join {PRODUCT_NAME} to connect your Codeforces progress with your team.
      </p>

      <div className="mt-6 rounded-md border border-edge bg-raised p-4 sm:p-6">
        <RegisterForm />
      </div>

      <p className="mt-6 text-sm text-muted">
        Already have an account?{" "}
        <Link to="/login" className="font-semibold text-brand underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
