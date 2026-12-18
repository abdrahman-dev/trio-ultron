import { createBrowserRouter } from "react-router-dom";
import { AppLayout } from "../components/layout/AppLayout";
import { RequireAuth } from "../features/auth/RequireAuth";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { ChangePasswordPage } from "./pages/ChangePasswordPage";
import { CodeforcesPage } from "./pages/CodeforcesPage";
import { DashboardPage } from "./pages/DashboardPage";
import { GroupPage } from "./pages/GroupPage";
import { GroupsPage } from "./pages/GroupsPage";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { PlanPage } from "./pages/PlanPage";
import { PracticePage } from "./pages/PracticePage";
import { ProblemsPage } from "./pages/ProblemsPage";
import { ProfilePage } from "./pages/ProfilePage";
import { RegisterPage } from "./pages/RegisterPage";
import { TeamBuilderPage } from "./pages/TeamBuilderPage";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: <LandingPage /> },
      { path: "login", element: <LoginPage /> },
      { path: "register", element: <RegisterPage /> },
      {
        element: <RequireAuth />,
        children: [
          { path: "dashboard", element: <DashboardPage /> },
          { path: "practice", element: <PracticePage /> },
          { path: "profile", element: <ProfilePage /> },
          { path: "change-password", element: <ChangePasswordPage /> },
          { path: "codeforces", element: <CodeforcesPage /> },
          { path: "analytics", element: <AnalyticsPage /> },
          { path: "problems", element: <ProblemsPage /> },
          { path: "team-builder", element: <TeamBuilderPage /> },
          { path: "groups", element: <GroupsPage /> },
          { path: "groups/:groupId", element: <GroupPage /> },
          { path: "groups/:groupId/plans/:planId", element: <PlanPage /> },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
