import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight,
  CircleAlert,
  CircleCheck,
  ClipboardList,
  Clock,
  CloudOff,
  ShieldAlert,
  TriangleAlert,
} from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { useAuth } from "../../features/auth/AuthContext";
import {
  getOpenAssignedTasks,
  type TaskStudentStatus,
} from "../../features/coaching/api";
import { coachingKeys } from "../../features/coaching/coachingKeys";
import { getSyncStatus } from "../../features/codeforces/api";
import { codeforcesKeys } from "../../features/codeforces/codeforcesKeys";
import { SyncIndicator } from "../../features/codeforces/SyncIndicator";
import { ProblemLink } from "../../features/problems/ProblemLink";
import { formatDate } from "../../lib/format";

const SECONDARY_LINK_CLASS =
  "inline-flex min-h-[44px] items-center justify-center rounded-md border border-control-edge bg-surface px-3 py-1.5 text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-soft";
const PRIMARY_LINK_CLASS =
  "inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-md border border-brand bg-brand px-3 py-1.5 text-sm font-semibold text-on-brand transition-colors duration-150 ease-out hover:border-brand-hover hover:bg-brand-hover";

interface NextStepContent {
  title: string;
  description: string;
  to: string;
  cta: string;
}

const REVIEW_STEP: NextStepContent = {
  title: "Review your analytics and practice weak topics",
  description:
    "See which topics need more work, then pick problems from Problem Hub to practice.",
  to: "/analytics",
  cta: "Review analytics",
};

function TaskStatusBadge({ status }: { status: TaskStudentStatus }) {
  if (status === "SOLVED") {
    return (
      <Badge tone="success" icon={<CircleCheck aria-hidden="true" size={16} strokeWidth={1.65} />}>
        Solved
      </Badge>
    );
  }

  if (status === "OVERDUE") {
    return (
      <Badge tone="danger" icon={<TriangleAlert aria-hidden="true" size={16} strokeWidth={1.65} />}>
        Overdue
      </Badge>
    );
  }

  return (
    <Badge tone="neutral" icon={<Clock aria-hidden="true" size={16} strokeWidth={1.65} />}>
      Pending
    </Badge>
  );
}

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-heading text-3xl font-bold">Dashboard</h1>
        <SyncIndicator />
      </div>
      {passwordChanged ? (
        <div className="max-w-md">
          <FormAlert tone="success">Password updated.</FormAlert>
        </div>
      ) : null}
      {user && !user.cfVerified ? (
        <div className="flex max-w-xl flex-wrap items-center gap-3 rounded-md border border-edge bg-raised p-4">
          <ShieldAlert aria-hidden="true" size={20} strokeWidth={1.65} className="text-warning" />
          <p className="flex-1 text-sm font-medium text-ink">
            Verify your Codeforces handle to unlock analytics.
          </p>
          <Link to="/codeforces" className={SECONDARY_LINK_CLASS}>
            Verify handle
          </Link>
        </div>
      ) : null}
      {codeforcesUnavailable ? (
        <div className="flex max-w-xl flex-wrap items-center gap-3 rounded-md border border-edge bg-raised p-4">
          <CloudOff aria-hidden="true" size={20} strokeWidth={1.65} className="text-warning" />
          <p className="flex-1 text-sm font-medium text-ink">
            Codeforces is unreachable right now. Showing your last synced data.
          </p>
        </div>
      ) : null}
      {user ? (
        <p className="text-muted">
          Signed in as {user.displayName} ({user.email}).
        </p>
      ) : null}

      <section
        aria-labelledby="next-step-heading"
        className="rounded-md border border-edge bg-raised p-4 sm:p-6"
      >
        <h2
          id="next-step-heading"
          className="font-mono text-xs font-semibold uppercase tracking-wide text-muted"
        >
          Next step
        </h2>
        {nextStepPending ? (
          <div className="mt-3 space-y-3" role="status" aria-live="polite">
            <span className="sr-only">Loading your next step</span>
            <div
              aria-hidden="true"
              className="h-6 w-64 max-w-full rounded-sm border border-edge bg-surface"
            />
            <div
              aria-hidden="true"
              className="h-4 w-full max-w-lg rounded-sm border border-edge bg-surface"
            />
            <div
              aria-hidden="true"
              className="h-11 w-36 rounded-md border border-edge bg-surface"
            />
          </div>
        ) : nextStepFailed ? (
          <div className="mt-3">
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
          <div className="mt-2">
            <h3 className="font-heading text-xl font-bold">{nextStep.title}</h3>
            <p className="mt-1 max-w-2xl text-sm text-muted">{nextStep.description}</p>
            <Link to={nextStep.to} className={`${PRIMARY_LINK_CLASS} mt-4`}>
              {nextStep.cta}
              <ArrowRight aria-hidden="true" size={16} strokeWidth={1.65} />
            </Link>
          </div>
        ) : null}
      </section>

      <section
        id="assigned-to-you"
        aria-labelledby="assigned-heading"
        className="rounded-md border border-edge bg-raised p-4 sm:p-6"
      >
        <h2 id="assigned-heading" className="font-heading text-xl font-bold">
          Assigned to you
        </h2>
        <p className="mt-1 text-sm text-muted">Open tasks from your training groups.</p>
        <div className="mt-4">
          {assignedTasksQuery.isPending ? (
            <div className="space-y-2" role="status" aria-live="polite">
              <span className="sr-only">Loading assigned tasks</span>
              <div
                aria-hidden="true"
                className="h-20 rounded-md border border-edge bg-surface"
              />
              <div
                aria-hidden="true"
                className="h-20 rounded-md border border-edge bg-surface"
              />
            </div>
          ) : assignedTasksQuery.isError ? (
            <div className="rounded-md border border-edge bg-surface p-4">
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
            <div className="rounded-md border border-edge bg-surface p-6 text-center">
              <ClipboardList
                aria-hidden="true"
                size={24}
                strokeWidth={1.65}
                className="mx-auto text-muted"
              />
              <p className="mt-2 font-semibold text-ink">No open tasks assigned</p>
              <p className="mt-1 text-sm text-muted">
                When a coach assigns problems to you, they will appear here.
              </p>
              <Link to="/problems" className={`${SECONDARY_LINK_CLASS} mt-4`}>
                Open Problem Hub
              </Link>
            </div>
          ) : (
            <ul className="space-y-2">
              {openTasks.map((task) => (
                <li
                  key={`${task.planId}-${task.taskId}`}
                  className="rounded-md border border-edge bg-surface p-4"
                >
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

      <section aria-labelledby="modules-heading">
        <h2 id="modules-heading" className="font-heading text-xl font-bold">
          All modules
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to="/analytics" className={SECONDARY_LINK_CLASS}>
            Analytics
          </Link>
          <Link to="/problems" className={SECONDARY_LINK_CLASS}>
            Problem Hub
          </Link>
          <Link to="/groups" className={SECONDARY_LINK_CLASS}>
            My groups
          </Link>
          <Link to="/team-builder" className={SECONDARY_LINK_CLASS}>
            Team Builder
          </Link>
          <Link to="/codeforces" className={SECONDARY_LINK_CLASS}>
            Codeforces account
          </Link>
          <Link to="/change-password" className={SECONDARY_LINK_CLASS}>
            Change password
          </Link>
        </div>
      </section>
    </div>
  );
}
