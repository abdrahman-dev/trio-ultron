import { LogOut } from "lucide-react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { Button } from "../ui/Button";
import { useAuth } from "../../features/auth/AuthContext";
import { PRODUCT_NAME } from "../../lib/product";

const NAV_LINK_CLASS =
  "inline-flex min-h-[44px] items-center rounded-md px-3 text-sm font-semibold text-brand transition-colors duration-150 ease-out hover:bg-soft";

const AUTH_NAV_LINKS: { to: string; label: string; end?: boolean }[] = [
  { to: "/dashboard", label: "Dashboard", end: true },
  { to: "/practice", label: "My Practice" },
  { to: "/analytics", label: "Analytics" },
  { to: "/problems", label: "Problem Hub" },
  { to: "/groups", label: "My groups" },
  { to: "/team-builder", label: "Team Builder" },
];

export function AppLayout() {
  const { user, status, logout, isLoggingOut, logoutError } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:text-brand"
      >
        Skip to content
      </a>
      <header className="border-b border-edge bg-surface">
        <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center gap-x-4 gap-y-1 px-6 py-2">
          <Link
            to="/"
            className="order-1 inline-flex min-h-[44px] items-center font-heading text-xl font-bold text-brand transition-colors duration-150 ease-out hover:text-brand-hover"
          >
            {PRODUCT_NAME}
          </Link>

          {status === "authenticated" && user ? (
            <nav
              aria-label="Main navigation"
              className="order-3 flex w-full flex-wrap items-center gap-1 lg:order-2 lg:w-auto"
            >
              {AUTH_NAV_LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end ?? false}
                  className={({ isActive }) =>
                    `inline-flex min-h-[44px] items-center rounded-md px-3 text-sm font-semibold transition-colors duration-150 ease-out ${
                      isActive ? "bg-soft text-brand" : "text-muted hover:bg-soft hover:text-ink"
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
          ) : null}

          <div
            className={`order-2 ${
              status === "authenticated" && user ? "lg:order-3 " : ""
            }ml-auto flex flex-wrap items-center justify-end gap-2`}
          >
            {status === "loading" ? (
              <div
                aria-hidden="true"
                className="h-6 w-24 rounded-sm border border-edge bg-raised"
              />
            ) : status === "authenticated" && user ? (
              <>
                {logoutError ? (
                  <span role="alert" className="text-sm font-medium text-danger">
                    Could not log out. Try again.
                  </span>
                ) : null}
                <span
                  title={user.displayName}
                  className="hidden max-w-48 truncate text-sm font-medium text-ink sm:inline"
                >
                  {user.displayName}
                </span>
                <Button
                  variant="ghost"
                  onClick={logout}
                  disabled={isLoggingOut}
                  aria-busy={isLoggingOut}
                >
                  <LogOut aria-hidden="true" size={16} strokeWidth={1.65} />
                  {isLoggingOut ? "Logging out..." : "Log out"}
                </Button>
              </>
            ) : (
              <>
                <Link to="/login" className={NAV_LINK_CLASS}>
                  Log in
                </Link>
                <Link to="/register" className={NAV_LINK_CLASS}>
                  Create account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main id="main-content" className="mx-auto w-full max-w-[1280px] flex-1 px-6 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-edge bg-surface">
        <div className="mx-auto w-full max-w-[1280px] px-6 py-6 text-sm text-muted">
          {PRODUCT_NAME} footer placeholder
        </div>
      </footer>
    </div>
  );
}
