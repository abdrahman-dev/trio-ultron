import type { ReactNode } from "react";

interface AuthShellProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  return (
    <div className="auth-page">
      <section className="auth-card">
        <p className="auth-kicker">Your training workspace</p>
        <h1 className="page-title">{title}</h1>
        <p className="page-lede">{description}</p>
        <div className="auth-form">{children}</div>
        {footer ? <div className="auth-foot">{footer}</div> : null}
      </section>
      <p className="auth-caption">Practice, track your progress, and build your team in one place.</p>
    </div>
  );
}
