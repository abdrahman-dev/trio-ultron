import { Link } from "react-router-dom";
import { AuthShell } from "../../components/layout/AuthShell";
import { RegisterForm } from "../../features/auth/RegisterForm";
import { PRODUCT_NAME } from "../../lib/product";

export function RegisterPage() {
  return (
    <AuthShell
      title="Create account"
      description={`Join ${PRODUCT_NAME} to connect your Codeforces progress with your team.`}
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
