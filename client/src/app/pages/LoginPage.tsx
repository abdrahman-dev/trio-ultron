import { Link } from "react-router-dom";
import { AuthShell } from "../../components/layout/AuthShell";
import { LoginForm } from "../../features/auth/LoginForm";
import { PRODUCT_NAME } from "../../lib/product";

export function LoginPage() {
  return (
    <AuthShell
      title="Log in"
      description={`Welcome back. Log in to continue to ${PRODUCT_NAME}.`}
      footer={
        <>
          New to {PRODUCT_NAME}?{" "}
          <Link to="/register">Create an account</Link>
        </>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}
