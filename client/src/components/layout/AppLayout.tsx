import { useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  CircleUserRound,
  ClipboardList,
  KeyRound,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link, Navigate, NavLink, Outlet, useLocation } from "react-router-dom";
import { TrioMark, TrioMarkDefinitions } from "../../features/landing/TrioMark";
import { useAuth } from "../../features/auth/AuthContext";
import { ThemeToggle } from "../../features/theme/ThemeToggle";
import { useTheme } from "../../features/theme/useTheme";
import { PRODUCT_NAME } from "../../lib/product";

interface WorkspaceLink {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const WORKSPACE_SECTIONS: { label: string; links: WorkspaceLink[] }[] = [
  {
    label: "Training",
    links: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, end: true },
      { to: "/practice", label: "My Practice", icon: ClipboardList },
      { to: "/analytics", label: "Analytics", icon: BarChart3 },
      { to: "/problems", label: "Problem Hub", icon: BookOpen },
    ],
  },
  {
    label: "Your teams",
    links: [
      { to: "/groups", label: "My groups", icon: UsersRound },
      { to: "/team-builder", label: "Team Builder", icon: Users },
    ],
  },
];

const ALL_WORKSPACE_LINKS = WORKSPACE_SECTIONS.flatMap((section) => section.links);

function currentSection(pathname: string): string {
  if (/^\/groups\/[^/]+\/plans\//.test(pathname)) return "Training plan";
  if (/^\/groups\/[^/]+/.test(pathname)) return "Group workspace";
  if (pathname.startsWith("/profile")) return "Profile";
  if (pathname.startsWith("/codeforces")) return "Codeforces account";
  if (pathname.startsWith("/change-password")) return "Change password";
  if (pathname === "/login") return "Log in";
  if (pathname === "/register") return "Create account";

  return (
    ALL_WORKSPACE_LINKS.find((link) =>
      link.end ? pathname === link.to : pathname.startsWith(link.to),
    )?.label ?? "Workspace"
  );
}

function WorkspaceNavigation({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Workspace navigation" className="workspace-nav">
      {WORKSPACE_SECTIONS.map((section) => (
        <div key={section.label} className="workspace-nav-section">
          <p className="workspace-nav-label">{section.label}</p>
          <ul>
            {section.links.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end ?? false}
                  onClick={onNavigate}
                  className={({ isActive }) => `workspace-nav-link${isActive ? " is-active" : ""}`}
                >
                  <Icon aria-hidden="true" size={18} strokeWidth={1.75} />
                  <span>{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

const PAGE_TITLES: Record<string, string> = {
  "/login": "Log in · Trio",
  "/register": "Create account · Trio",
  "/dashboard": "Dashboard · Trio",
  "/practice": "My Practice · Trio",
  "/analytics": "Analytics · Trio",
  "/problems": "Problem Hub · Trio",
  "/groups": "My groups · Trio",
  "/team-builder": "Team Builder · Trio",
  "/profile": "Profile · Trio",
  "/codeforces": "Codeforces account · Trio",
  "/change-password": "Change password · Trio",
};

function pageTitle(pathname: string): string {
  const match = Object.entries(PAGE_TITLES)
    .filter(([path]) => pathname === path || pathname.startsWith(`${path}/`))
    .sort(([a], [b]) => b.length - a.length)[0];

  return match?.[1] ?? "Trio — Three strengths. One team.";
}

export function AppLayout() {
  const { user, status, logout, isLoggingOut, logoutError } = useAuth();
  const { theme } = useTheme();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.title = pageTitle(location.pathname);
  }, [location.pathname]);

  if (location.pathname === "/") return <Outlet />;

  if (status === "loading") {
    return (
      <div className="app-loading" role="status" aria-live="polite">
        <TrioMarkDefinitions />
        <span className="app-loading-mark">
          <TrioMark />
        </span>
        <p className="app-loading-text">Checking your session</p>
      </div>
    );
  }

  if (
    status === "authenticated" &&
    (location.pathname === "/login" || location.pathname === "/register")
  ) {
    return <Navigate to="/dashboard" replace />;
  }

  if (status === "authenticated" && user) {
    const initial = user.displayName.trim().charAt(0).toUpperCase() || "T";

    return (
      <div className="workspace-shell" data-theme={theme}>
        <TrioMarkDefinitions />
        <a href="#main-content" className="app-skip">
          Skip to content
        </a>

        <aside className="workspace-sidebar">
          <Link
            to="/dashboard"
            className="workspace-brand"
            aria-label={`${PRODUCT_NAME} dashboard`}
          >
            <TrioMark />
            <span>{PRODUCT_NAME}</span>
          </Link>

          <WorkspaceNavigation />

          <div className="workspace-sidebar-bottom">
            <div className="workspace-cf-card">
              <div className="workspace-cf-heading">
                <Link2 aria-hidden="true" size={17} strokeWidth={1.75} />
                <span>Codeforces</span>
                <span className={`workspace-cf-pill${user.cfVerified ? " is-verified" : ""}`}>
                  {user.cfVerified ? "Verified" : "Not connected"}
                </span>
              </div>
              {user.cfVerified && user.cfHandle ? (
                <p className="workspace-cf-handle">{user.cfHandle}</p>
              ) : null}
              <Link to="/codeforces" className="workspace-cf-link">
                {user.cfVerified ? "Manage account" : "Connect Codeforces"}
              </Link>
            </div>
            <NavLink
              to="/profile"
              className={({ isActive }) => `workspace-settings-link${isActive ? " is-active" : ""}`}
            >
              <CircleUserRound aria-hidden="true" size={17} strokeWidth={1.75} />
              Profile
            </NavLink>
            <NavLink
              to="/change-password"
              className={({ isActive }) => `workspace-settings-link${isActive ? " is-active" : ""}`}
            >
              <KeyRound aria-hidden="true" size={17} strokeWidth={1.75} />
              Change password
            </NavLink>
          </div>
        </aside>

        <div className="workspace-content">
          <header className="workspace-mobile-header">
            <Link
              to="/dashboard"
              className="workspace-brand"
              aria-label={`${PRODUCT_NAME} dashboard`}
            >
              <TrioMark />
              <span>{PRODUCT_NAME}</span>
            </Link>
            <button
              type="button"
              className="workspace-menu-button"
              aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={mobileOpen}
              aria-controls="workspace-mobile-menu"
              onClick={() => setMobileOpen((current) => !current)}
            >
              {mobileOpen ? (
                <X aria-hidden="true" size={21} strokeWidth={1.75} />
              ) : (
                <Menu aria-hidden="true" size={21} strokeWidth={1.75} />
              )}
            </button>
          </header>

          {mobileOpen ? (
            <div id="workspace-mobile-menu" className="workspace-mobile-menu">
              <WorkspaceNavigation onNavigate={() => setMobileOpen(false)} />
              <div className="workspace-mobile-account">
                <Link to="/profile" className="workspace-nav-link">
                  <CircleUserRound aria-hidden="true" size={18} strokeWidth={1.75} />
                  Profile
                </Link>
                <Link to="/codeforces" className="workspace-nav-link">
                  <Link2 aria-hidden="true" size={18} strokeWidth={1.75} />
                  Codeforces account
                </Link>
                <Link to="/change-password" className="workspace-nav-link">
                  <KeyRound aria-hidden="true" size={18} strokeWidth={1.75} />
                  Change password
                </Link>
                <div className="workspace-mobile-theme">
                  <span>Theme</span>
                  <ThemeToggle />
                </div>
                <button
                  type="button"
                  className="workspace-nav-link workspace-mobile-logout"
                  onClick={logout}
                  disabled={isLoggingOut}
                >
                  <LogOut aria-hidden="true" size={18} strokeWidth={1.75} />
                  {isLoggingOut ? "Logging out..." : "Log out"}
                </button>
              </div>
            </div>
          ) : null}

          <header className="workspace-topbar">
            <div className="workspace-topbar-inner">
              <div className="workspace-breadcrumb">
                <span>Workspace</span>
                <span aria-hidden="true">/</span>
                <strong>{currentSection(location.pathname)}</strong>
              </div>
              <div className="workspace-account">
                {logoutError ? (
                  <span role="alert" className="workspace-logout-error">
                    Could not log out. Try again.
                  </span>
                ) : null}
                <ThemeToggle />
                <Link
                  to="/profile"
                  className="workspace-profile-link"
                  aria-label="Open your profile"
                >
                  <span className="workspace-avatar" aria-hidden="true">
                    {initial}
                  </span>
                  <span className="workspace-user-name" title={user.email}>
                    {user.displayName}
                  </span>
                </Link>
                <span className="workspace-account-divider" aria-hidden="true" />
                <button
                  type="button"
                  className="workspace-logout"
                  onClick={logout}
                  disabled={isLoggingOut}
                  aria-busy={isLoggingOut}
                >
                  <LogOut aria-hidden="true" size={17} strokeWidth={1.75} />
                  <span>{isLoggingOut ? "Logging out..." : "Log out"}</span>
                </button>
              </div>
            </div>
          </header>

          <main id="main-content" className="workspace-main">
            <Outlet />
          </main>

          <footer className="workspace-footer">
            <span>{PRODUCT_NAME} · BATU ICPC</span>
            <span>Practice with purpose.</span>
          </footer>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell auth-layout" data-theme={theme}>
      <TrioMarkDefinitions />
      <a href="#main-content" className="app-skip">
        Skip to content
      </a>

      <header className="auth-header">
        <div className="auth-header-inner">
          <Link to="/" className="workspace-brand" aria-label={`${PRODUCT_NAME} home`}>
            <TrioMark />
            <span>{PRODUCT_NAME}</span>
          </Link>
          <div className="auth-header-actions">
            <ThemeToggle />
            <Link to="/login" className="link-button link-button-ghost">
              Log in
            </Link>
            <Link to="/register" className="link-button link-button-primary">
              Create account
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="app-main auth-main">
        <Outlet />
      </main>

      <footer className="auth-footer">
        <span>{PRODUCT_NAME} · BATU ICPC</span>
        <span>Practice with purpose.</span>
      </footer>
    </div>
  );
}
