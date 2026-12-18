import { useQuery } from "@tanstack/react-query";
import { Activity, CircleAlert, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, type BadgeTone } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { formatRelativeTime } from "../../lib/format";
import { analyticsKeys } from "./analyticsKeys";
import { getMyActivity, type ActivityVerdict } from "./api";

const ACTIVITY_LIMIT = 8;

const VERDICT_META: Record<ActivityVerdict, { label: string; tone: BadgeTone }> = {
  AC: { label: "Accepted", tone: "success" },
  WA: { label: "Wrong answer", tone: "danger" },
  TLE: { label: "Time limit", tone: "warning" },
  RTE: { label: "Runtime error", tone: "danger" },
  MLE: { label: "Memory limit", tone: "warning" },
  CE: { label: "Compilation error", tone: "info" },
  OTHER: { label: "Other", tone: "neutral" },
};

export function RecentActivityPanel() {
  const activityQuery = useQuery({
    queryKey: analyticsKeys.activity(ACTIVITY_LIMIT),
    queryFn: ({ signal }) => getMyActivity(ACTIVITY_LIMIT, signal),
    retry: 1,
  });

  const items = activityQuery.data?.items ?? [];

  return (
    <section id="recent-activity" aria-labelledby="activity-heading" className="panel">
      <div className="panel-head">
        <div>
          <h2 id="activity-heading" className="panel-title">
            Recent activity
          </h2>
          <p className="panel-note">Your latest Codeforces submissions after each sync.</p>
        </div>
        <Link
          to="/practice"
          className="inline-flex min-h-[44px] items-center text-sm font-semibold text-brand hover:underline"
        >
          My Practice
        </Link>
      </div>
      <div className="panel-body">
        {activityQuery.isPending ? (
          <div className="space-y-2" role="status" aria-live="polite">
            <span className="sr-only">Loading recent activity</span>
            <div aria-hidden="true" className="skeleton h-16" />
            <div aria-hidden="true" className="skeleton h-16" />
          </div>
        ) : activityQuery.isError ? (
          <div className="inset">
            <p className="flex items-center gap-2 text-sm text-muted">
              <CircleAlert
                aria-hidden="true"
                size={18}
                strokeWidth={1.65}
                className="shrink-0 text-danger"
              />
              We couldn&apos;t load your recent activity.
            </p>
            <Button variant="secondary" className="mt-3" onClick={() => void activityQuery.refetch()}>
              Try again
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <span className="empty-state-icon">
              <Activity aria-hidden="true" size={24} strokeWidth={1.65} />
            </span>
            <p className="empty-state-title">No submissions yet</p>
            <p className="empty-state-text">
              Sync your Codeforces submissions to see your latest activity here.
            </p>
            <Link to="/codeforces" className="link-button empty-state-action">
              Connect Codeforces
            </Link>
          </div>
        ) : (
          <ul className="inset-list">
            {items.map((item) => {
              const verdict = VERDICT_META[item.verdict];

              return (
                <li key={item.cfSubmissionId}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <a
                      href={item.problem.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] min-w-0 items-center gap-1.5 font-semibold text-brand hover:underline"
                    >
                      <span className="min-w-0 truncate">
                        {item.problem.contestId}
                        {item.problem.index} · {item.problem.name}
                      </span>
                      <ExternalLink
                        aria-hidden="true"
                        className="shrink-0"
                        size={15}
                        strokeWidth={1.65}
                      />
                    </a>
                    <Badge tone={verdict.tone}>{verdict.label}</Badge>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted">
                    <span>
                      {item.problem.rating === null ? "Unrated" : `Rating ${item.problem.rating}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeTime(item.submittedAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.language}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
