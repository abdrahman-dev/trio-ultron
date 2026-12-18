import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  CloudOff,
  ShieldAlert,
  Users,
  UsersRound,
} from "lucide-react";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { RecentActivityPanel } from "../../features/analytics/RecentActivityPanel";
import { useAuth } from "../../features/auth/AuthContext";
import { getOpenAssignedTasks } from "../../features/coaching/api";
import { TaskStatusBadge } from "../../features/coaching/TaskStatusBadge";
import { coachingKeys } from "../../features/coaching/coachingKeys";
import { getSyncStatus } from "../../features/codeforces/api";
import { codeforcesKeys } from "../../features/codeforces/codeforcesKeys";
import { SyncIndicator } from "../../features/codeforces/SyncIndicator";
import { ProblemLink } from "../../features/problems/ProblemLink";
import { formatDate } from "../../lib/format";

const SECONDARY_LINK_CLASS = "link-button";
const PRIMARY_LINK_CLASS = "link-button link-button-primary";

interface NextStepContent {
  title: string;
  description: string;
  to: string;
  cta: string;
}

const REVIEW_STEP: NextStepContent = {
  title: "Review your analytics and practice weak topics",
  description: "See which topics need more work, then pick problems from Problem Hub to practice.",
  to: "/analytics",
  cta: "Review analytics",
};

export function DashboardPage() {
  const { user } = useAuth();
  const location = useLocation();
  const passwordChanged =
    (location.state as { passwordChanged?: boolean } | null)?.passwordChanged ?? false;

  const syncStatusQuery = useQuery({
    queryKey: codeforcesKeys.syncStatus,
    queryFn: getSyncStatus,
    enabled: user?.cfVerified ?? false,
  });
  const lastSyncedAt = syncStatusQuery.data?.lastSyncedAt ?? user?.lastSyncedAt ?? null;
  const assignedTasksQuery = useQuery({
    queryKey: coachingKeys.assignedTasks(lastSyncedAt),
    queryFn: getOpenAssignedTasks,
    enabled: Boolean(user) && (!user?.cfVerified || !syncStatusQuery.isPending),
  });

  const openTasks = assignedTasksQuery.data ?? [];
  let nextStep: NextStepContent | null = null;
  let nextStepPending = false;
  let nextStepFailed = false;

  if (user) {
    if (!user.cfVerified) {
      nextStep = {
        title: "Verify your Codeforces handle",
        description:
          "Confirm ownership with a one-time compile-error challenge so Trio can use your real submissions.",
        to: "/codeforces",
        cta: "Verify handle",
      };
    } else if (syncStatusQuery.isPending) {
      nextStepPending = true;
    } else if (syncStatusQuery.isError) {
      nextStepFailed = true;
    } else if (!lastSyncedAt) {
      nextStep = {
        title: "Sync your Codeforces submissions",
        description:
          "Your handle is verified. Sync your submissions to unlock analytics, recommendations, and task progress.",
        to: "/codeforces",
        cta: "Sync submissions",
      };
    } else if (assignedTasksQuery.isPending) {
      nextStepPending = true;
    } else if (assignedTasksQuery.isError) {
      nextStep = REVIEW_STEP;
    } else if (openTasks.length > 0) {
      const [firstTask] = openTasks;
      if (firstTask) {
        nextStep = {
          title: "Work on your assigned tasks",
          description: `You have ${openTasks.length} open task${openTasks.length === 1 ? "" : "s"} from your coach. Solve a problem on Codeforces, then sync to update your progress.`,
          to: `/groups/${firstTask.groupId}/plans/${firstTask.planId}`,
          cta: "Open assigned tasks",
        };
      } else {
        nextStep = REVIEW_STEP;
      }
    } else {
      nextStep = REVIEW_STEP;
    }
  }

  const codeforcesUnavailable =
    syncStatusQuery.data?.errorCode === "CODEFORCES_UNAVAILABLE" && lastSyncedAt !== null;

  return (
    <div className="page">
      <header className="page-head page-head-row">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-lede">
            Your next step, assigned tasks, and every module in one place.
          </p>
        </div>
        <SyncIndicator />
      </header>

      {passwordChanged ? (
        <div className="max-w-xl">
          <FormAlert tone="success">Password updated.</FormAlert>
        </div>
      ) : null}

      {user && !user.cfVerified ? (
        <div className="notice max-w-2xl">
          <ShieldAlert aria-hidden="true" size={20} strokeWidth={1.65} className="text-warning" />
          <p>Verify your Codeforces handle to unlock analytics.</p>
          <Link to="/codeforces" className={SECONDARY_LINK_CLASS}>
            Verify handle
          </Link>
        </div>
      ) : null}

      {codeforcesUnavailable ? (
        <div className="notice max-w-2xl">
          <CloudOff aria-hidden="true" size={20} strokeWidth={1.65} className="text-warning" />
          <p>Codeforces is unreachable right now. Showing your last synced data.</p>
        </div>
      ) : null}

      <div className="dashboard-layout">
        <div className="dashboard-main">
          <section aria-labelledby="next-step-heading" className="panel next-panel">
            <h2 id="next-step-heading" className="panel-kicker">
              Next step
            </h2>
            {nextStepPending ? (
              <div className="mt-4 space-y-3" role="status" aria-live="polite">
                <span className="sr-only">Loading your next step</span>
                <div aria-hidden="true" className="skeleton h-7 w-64 max-w-full" />
                <div aria-hidden="true" className="skeleton h-4 w-full max-w-lg" />
                <div aria-hidden="true" className="skeleton h-11 w-36" />
              </div>
            ) : nextStepFailed ? (
              <div className="mt-4">
                <p className="flex items-center gap-2 text-sm text-muted">
                  <CircleAlert
                    aria-hidden="true"
                    size={18}
                    strokeWidth={1.65}
                    className="shrink-0 text-danger"
                  />
                  We couldn&apos;t load your next step.
                </p>
                <Button
                  variant="secondary"
                  className="mt-3"
                  onClick={() => void syncStatusQuery.refetch()}
                >
                  Try again
                </Button>
              </div>
            ) : nextStep ? (
              <div className="mt-3">
                <h3 className="font-heading text-2xl font-extrabold tracking-[-0.03em]">
                  {nextStep.title}
                </h3>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
                  {nextStep.description}
                </p>
                <Link to={nextStep.to} className={`${PRIMARY_LINK_CLASS} mt-4`}>
                  {nextStep.cta}
                  <ArrowRight aria-hidden="true" size={16} strokeWidth={1.65} />
                </Link>
              </div>
            ) : null}
          </section>

          <section id="assigned-to-you" aria-labelledby="assigned-heading" className="panel">
            <div className="panel-head">
              <div>
                <h2 id="assigned-heading" className="panel-title">
                  Assigned to you
                </h2>
                <p className="panel-note">Open tasks from your training groups.</p>
              </div>
            </div>
            <div className="panel-body">
              {assignedTasksQuery.isPending ? (
                <div className="space-y-2" role="status" aria-live="polite">
                  <span className="sr-only">Loading assigned tasks</span>
                  <div aria-hidden="true" className="skeleton h-20" />
                  <div aria-hidden="true" className="skeleton h-20" />
                </div>
              ) : assignedTasksQuery.isError ? (
                <div className="inset">
                  <p className="flex items-center gap-2 text-sm text-muted">
                    <CircleAlert
                      aria-hidden="true"
                      size={18}
                      strokeWidth={1.65}
                      className="shrink-0 text-danger"
                    />
                    We couldn&apos;t load your assigned tasks.
                  </p>
                  <Button
                    variant="secondary"
                    className="mt-3"
                    onClick={() => void assignedTasksQuery.refetch()}
                  >
                    Try again
                  </Button>
                </div>
              ) : openTasks.length === 0 ? (
                <div className="empty-state">
                  <span className="empty-state-icon">
                    <ClipboardList aria-hidden="true" size={24} strokeWidth={1.65} />
                  </span>
                  <p className="empty-state-title">No open tasks assigned</p>
                  <p className="empty-state-text">
                    When a coach assigns problems to you, they will appear here.
                  </p>
                  <Link to="/problems" className={`${SECONDARY_LINK_CLASS} empty-state-action`}>
                    Open Problem Hub
                  </Link>
                </div>
              ) : (
                <ul className="inset-list">
                  {openTasks.map((task) => (
                    <li key={`${task.planId}-${task.taskId}`}>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <ProblemLink problem={task.problem} />
                        </div>
                        <TaskStatusBadge status={task.status} />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted">
                        <span>{task.groupName}</span>
                        <span aria-hidden="true">·</span>
                        <Link
                          to={`/groups/${task.groupId}/plans/${task.planId}`}
                          className="inline-flex min-h-[44px] items-center font-semibold text-brand hover:underline"
                        >
                          {task.planTitle}
                        </Link>
                        {task.deadline ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Deadline: {formatDate(task.deadline)}</span>
                          </>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <RecentActivityPanel />
        </div>

        <aside className="dashboard-aside" aria-label="Dashboard shortcuts">
          <section aria-labelledby="modules-heading" className="panel">
            <h2 id="modules-heading" className="panel-title">
              Explore workspace
            </h2>
            <ul className="module-list">
              <li>
                <Link to="/analytics" className="module-link">
                  <BarChart3 aria-hidden="true" size={18} strokeWidth={1.75} />
                  <span className="module-link-copy">
                    <strong>Analytics</strong>
                    <span>See your strong and weak topics</span>
                  </span>
                  <ChevronRight aria-hidden="true" size={16} strokeWidth={1.75} />
                </Link>
              </li>
              <li>
                <Link to="/problems" className="module-link">
                  <BookOpen aria-hidden="true" size={18} strokeWidth={1.75} />
                  <span className="module-link-copy">
                    <strong>Problem Hub</strong>
                    <span>Find your next problem</span>
                  </span>
                  <ChevronRight aria-hidden="true" size={16} strokeWidth={1.75} />
                </Link>
              </li>
              <li>
                <Link to="/groups" className="module-link">
                  <UsersRound aria-hidden="true" size={18} strokeWidth={1.75} />
                  <span className="module-link-copy">
                    <strong>My groups</strong>
                    <span>Open your training groups</span>
                  </span>
                  <ChevronRight aria-hidden="true" size={16} strokeWidth={1.75} />
                </Link>
              </li>
              <li>
                <Link to="/team-builder" className="module-link">
                  <Users aria-hidden="true" size={18} strokeWidth={1.75} />
                  <span className="module-link-copy">
                    <strong>Team Builder</strong>
                    <span>Build a balanced three-person team</span>
                  </span>
                  <ChevronRight aria-hidden="true" size={16} strokeWidth={1.75} />
                </Link>
              </li>
            </ul>
          </section>

          {user ? (
            <section aria-labelledby="account-heading" className="panel">
              <h2 id="account-heading" className="panel-title">
                Your account
              </h2>
              <p className="mt-3 truncate text-sm font-semibold text-ink" title={user.displayName}>
                {user.displayName}
              </p>
              <p className="mt-1 break-all text-xs leading-relaxed text-muted">{user.email}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link to="/profile" className={PRIMARY_LINK_CLASS}>
                  Open profile
                </Link>
                <Link to="/codeforces" className={SECONDARY_LINK_CLASS}>
                  Codeforces
                </Link>
              </div>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
