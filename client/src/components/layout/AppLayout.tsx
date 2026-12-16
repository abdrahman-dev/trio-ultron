import { LogOut } from "lucide-react";
import { Link, Outlet } from "react-router-dom";
import { Button } from "../ui/Button";
import { useAuth } from "../../features/auth/AuthContext";
import { PRODUCT_NAME } from "../../lib/product";

const NAV_LINK_CLASS =
  "inline-flex min-h-[44px] items-center rounded-md px-3 text-sm font-semibold text-brand transition-colors duration-150 ease-out hover:bg-soft";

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
        <div className="mx-auto flex min-h-16 w-full max-w-[1280px] flex-wrap items-center gap-3 px-6 py-2">
          <Link
            to="/"
            className="font-heading text-xl font-bold text-brand transition-colors duration-150 ease-out hover:text-brand-hover"
          >
            {PRODUCT_NAME}
          </Link>

          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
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
