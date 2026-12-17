import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  CircleAlert,
  ClipboardList,
  CloudOff,
  Lightbulb,
  Target,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { useAuth } from "../../features/auth/AuthContext";
import { getMyAnalytics } from "../../features/analytics/api";
import { analyticsKeys } from "../../features/analytics/analyticsKeys";
import { getOpenAssignedTasks } from "../../features/coaching/api";
import { coachingKeys } from "../../features/coaching/coachingKeys";
import { TaskStatusBadge } from "../../features/coaching/TaskStatusBadge";
import { getSyncStatus } from "../../features/codeforces/api";
import { codeforcesKeys } from "../../features/codeforces/codeforcesKeys";
import { SyncIndicator } from "../../features/codeforces/SyncIndicator";
import { getRecommendedProblems } from "../../features/problems/api";
import { ProblemLink } from "../../features/problems/ProblemLink";
import { problemKeys } from "../../features/problems/problemKeys";
import { formatDate } from "../../lib/format";

const SECONDARY_LINK_CLASS =
  "inline-flex min-h-[44px] items-center justify-center rounded-md border border-control-edge bg-surface px-3 py-1.5 text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-soft";

const TOPIC_LIMIT = 5;

function problemHubTagLink(tag: string): string {
  const params = new URLSearchParams({ tag });
  return `/problems?${params.toString()}`;
}

function SectionSkeleton({ label }: { label: string }) {
  return (
    <div className="mt-4 space-y-2" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="h-16 rounded-md border border-edge bg-surface" />
      <div aria-hidden="true" className="h-16 rounded-md border border-edge bg-surface" />
    </div>
  );
}

function SectionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="mt-4 rounded-md border border-edge bg-surface p-4">
      <p className="flex items-center gap-2 text-sm text-muted">
        <CircleAlert
          aria-hidden="true"
          size={18}
          strokeWidth={1.65}
          className="shrink-0 text-danger"
        />
        {message}
      </p>
      <Button variant="secondary" className="mt-3" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

export function PracticePage() {
  const { user } = useAuth();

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
  const analyticsQuery = useQuery({
    queryKey: analyticsKeys.me,
    queryFn: ({ signal }) => getMyAnalytics(signal),
    enabled: user?.cfVerified ?? false,
  });
  const recommendationsQuery = useQuery({
    queryKey: problemKeys.recommended,
    queryFn: ({ signal }) => getRecommendedProblems(signal),
    enabled: user?.cfVerified ?? false,
  });

  const openTasks = assignedTasksQuery.data ?? [];
  const analytics = analyticsQuery.data;
  const analyticsReady = Boolean(user?.cfVerified) && analytics?.verified !== false;
  const weakTags = (analytics?.weakTags ?? []).slice(0, TOPIC_LIMIT);
  const topicCount = analytics?.topics?.length ?? 0;
  const recommendations = recommendationsQuery.data ?? [];
  const codeforcesUnavailable =
    syncStatusQuery.data?.errorCode === "CODEFORCES_UNAVAILABLE" && lastSyncedAt !== null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold">My Practice</h1>
          <p className="mt-2 text-muted">
            Your assigned tasks, weak topics, and recommended problems in one place.
          </p>
        </div>
        <SyncIndicator />
      </div>

      {codeforcesUnavailable ? (
        <div className="flex max-w-xl flex-wrap items-center gap-3 rounded-md border border-edge bg-raised p-4">
          <CloudOff aria-hidden="true" size={20} strokeWidth={1.65} className="text-warning" />
          <p className="flex-1 text-sm font-medium text-ink">
            Codeforces is unreachable right now. Showing your last synced data.
          </p>
        </div>
      ) : null}

      <section
        aria-labelledby="practice-tasks-heading"
        className="rounded-md border border-edge bg-raised p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="practice-tasks-heading" className="font-heading text-xl font-bold">
            Assigned tasks
          </h2>
          {openTasks.length > 0 ? <Badge tone="brand">{openTasks.length} open</Badge> : null}
        </div>
        <p className="mt-1 text-sm text-muted">Open tasks from your training groups.</p>
        {assignedTasksQuery.isPending ? (
          <SectionSkeleton label="Loading assigned tasks" />
        ) : assignedTasksQuery.isError ? (
          <SectionError
            message="We couldn't load your assigned tasks."
            onRetry={() => void assignedTasksQuery.refetch()}
          />
        ) : openTasks.length === 0 ? (
          <div className="mt-4 rounded-md border border-edge bg-surface p-6 text-center">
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
          <ul className="mt-4 space-y-2">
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
      </section>

      <section
        aria-labelledby="practice-topics-heading"
        className="rounded-md border border-edge bg-raised p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="practice-topics-heading" className="font-heading text-xl font-bold">
            Focus topics
          </h2>
          <Link
            to="/analytics"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
          >
            Open Analytics
            <ArrowRight aria-hidden="true" size={16} strokeWidth={1.65} />
          </Link>
        </div>
        {!user?.cfVerified ? (
          <p className="mt-4 text-sm text-muted">
            Verify your Codeforces handle to build your weak-topic profile.{" "}
            <Link to="/codeforces" className="font-semibold text-brand hover:underline">
              Verify handle
            </Link>
          </p>
        ) : analyticsQuery.isPending ? (
          <SectionSkeleton label="Loading focus topics" />
        ) : analyticsQuery.isError ? (
          <SectionError
            message="We couldn't load your weak topics."
            onRetry={() => void analyticsQuery.refetch()}
          />
        ) : !analyticsReady ? (
          <p className="mt-4 text-sm text-muted">
            Your weak-topic profile isn't ready yet. Sync your Codeforces submissions, then check
            again.
          </p>
        ) : topicCount === 0 ? (
          <p className="mt-4 text-sm text-muted">
            No submissions yet. Sync your Codeforces submissions to build your profile.
          </p>
        ) : weakTags.length === 0 ? (
          <p className="mt-4 text-sm text-muted">
            No weak topics detected yet. Keep practicing, or browse Problem Hub for something new.
          </p>
        ) : (
          <ul className="mt-4 space-y-2">
            {weakTags.map((topic) => (
              <li key={topic.tag}>
                <Link
                  to={problemHubTagLink(topic.tag)}
                  className="flex min-h-[44px] flex-wrap items-center gap-2 rounded-md border border-edge bg-surface px-3 py-2 transition-colors duration-150 ease-out hover:bg-soft"
                >
                  <Target
                    aria-hidden="true"
                    size={16}
                    strokeWidth={1.65}
                    className="shrink-0 text-warning"
                  />
                  <span className="font-semibold text-ink">{topic.tag}</span>
                  <Badge tone="warning">Weak</Badge>
                  <span className="ml-auto text-sm text-muted">
                    {topic.solved} / {topic.attempted} solved
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    size={16}
                    strokeWidth={1.65}
                    className="text-brand"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="practice-recommendations-heading"
        className="rounded-md border border-edge bg-raised p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-center gap-2">
          <Lightbulb aria-hidden="true" size={20} strokeWidth={1.65} className="text-warning" />
          <h2 id="practice-recommendations-heading" className="font-heading text-xl font-bold">
            Recommended problems
          </h2>
        </div>
        {!user?.cfVerified ? (
          <p className="mt-4 text-sm text-muted">
            Verify your Codeforces handle to get weak-topic recommendations.
          </p>
        ) : recommendationsQuery.isPending ? (
          <SectionSkeleton label="Loading recommended problems" />
        ) : recommendationsQuery.isError ? (
          <SectionError
            message="We couldn't load your recommendations."
            onRetry={() => void recommendationsQuery.refetch()}
          />
        ) : recommendations.length === 0 ? (
          <p className="mt-4 text-sm text-muted">
            No recommendations yet. Sync your submissions to build your weak-topic profile, then
            check again.
          </p>
        ) : (
          <ul className="mt-4 space-y-2">
            {recommendations.map((problem) => (
              <li key={problem.id} className="rounded-md border border-edge bg-surface p-3">
                <ProblemLink problem={problem} />
                {problem.matchingTags.length > 0 ? (
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {problem.matchingTags.slice(0, 3).map((tag) => (
                      <Badge key={tag} tone="warning">
                        Weak: {tag}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="practice-actions-heading">
        <h2 id="practice-actions-heading" className="font-heading text-xl font-bold">
          Quick actions
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to="/codeforces" className={SECONDARY_LINK_CLASS}>
            Codeforces account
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
        </div>
      </section>
    </div>
  );
}
