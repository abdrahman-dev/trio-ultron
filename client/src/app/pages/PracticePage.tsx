import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CircleAlert, ClipboardList, CloudOff, Lightbulb, Target } from "lucide-react";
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

const SECONDARY_LINK_CLASS = "link-button";

const TOPIC_LIMIT = 5;

function problemHubTagLink(tag: string): string {
  const params = new URLSearchParams({ tag });
  return `/problems?${params.toString()}`;
}

function SectionSkeleton({ label }: { label: string }) {
  return (
    <div className="mt-4 space-y-2" role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="skeleton h-16" />
      <div aria-hidden="true" className="skeleton h-16" />
    </div>
  );
}

function SectionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="inset mt-4">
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
    <div className="page">
      <header className="page-head page-head-row">
        <div>
          <h1 className="page-title">My Practice</h1>
          <p className="page-lede">
            Your assigned tasks, weak topics, and recommended problems in one place.
          </p>
        </div>
        <SyncIndicator />
      </header>

      {codeforcesUnavailable ? (
        <div className="notice max-w-2xl">
          <CloudOff aria-hidden="true" size={20} strokeWidth={1.65} className="text-warning" />
          <p>Codeforces is unreachable right now. Showing your last synced data.</p>
        </div>
      ) : null}

      <div className="practice-layout">
        <div className="practice-main">
          <section aria-labelledby="practice-tasks-heading" className="panel">
            <div className="panel-head">
              <div>
                <h2 id="practice-tasks-heading" className="panel-title">
                  Assigned tasks
                </h2>
                <p className="panel-note">Open tasks from your training groups.</p>
              </div>
              {openTasks.length > 0 ? <Badge tone="brand">{openTasks.length} open</Badge> : null}
            </div>
            <div className="panel-body">
              {assignedTasksQuery.isPending ? (
                <SectionSkeleton label="Loading assigned tasks" />
              ) : assignedTasksQuery.isError ? (
                <SectionError
                  message="We couldn't load your assigned tasks."
                  onRetry={() => void assignedTasksQuery.refetch()}
                />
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
        </div>

        <div className="practice-side">
          <section aria-labelledby="practice-topics-heading" className="panel">
            <div className="panel-head">
              <h2 id="practice-topics-heading" className="panel-title">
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
                  Connect Codeforces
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
                Your weak-topic profile isn't ready yet. Sync your Codeforces submissions, then
                check again.
              </p>
            ) : topicCount === 0 ? (
              <p className="mt-4 text-sm text-muted">
                No submissions yet. Sync your Codeforces submissions to build your profile.
              </p>
            ) : weakTags.length === 0 ? (
              <p className="mt-4 text-sm text-muted">
                No weak topics detected yet. Keep practicing, or browse Problem Hub for something
                new.
              </p>
            ) : (
              <ul className="mt-4 space-y-2">
                {weakTags.map((topic) => (
                  <li key={topic.tag}>
                    <Link
                      to={problemHubTagLink(topic.tag)}
                      className="inset flex min-h-[44px] flex-wrap items-center gap-2 transition-colors duration-150 ease-out hover:border-[var(--blue-edge)] hover:bg-soft"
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

          <section aria-labelledby="practice-recommendations-heading" className="panel">
            <div className="flex items-center gap-2">
              <Lightbulb aria-hidden="true" size={18} strokeWidth={1.75} className="text-brand" />
              <h2 id="practice-recommendations-heading" className="panel-title">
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
              <ul className="inset-list mt-4">
                {recommendations.map((problem) => (
                  <li key={problem.id}>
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
        </div>
      </div>
    </div>
  );
}
