import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { getMyAnalytics, type TopicStats } from "../../features/analytics/api";
import { analyticsKeys } from "../../features/analytics/analyticsKeys";

const VERDICTS = [
  { key: "WA", label: "Wrong Answer", shortLabel: "WA", className: "bg-danger" },
  { key: "TLE", label: "Time Limit", shortLabel: "TLE", className: "bg-warning" },
  { key: "RTE", label: "Runtime Error", shortLabel: "RTE", className: "bg-info" },
  { key: "MLE", label: "Memory Limit", shortLabel: "MLE", className: "bg-secondary" },
] as const;

function problemHubTagLink(tag: string): string {
  const params = new URLSearchParams({ tag });
  return `/problems?${params.toString()}`;
}

function TopicRow({ topic }: { topic: TopicStats }) {
  const solvePercentage = Math.round(topic.solveRate * 100);

  return (
    <li className="rounded-md border border-edge bg-raised p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-heading text-lg font-bold">{topic.tag}</h3>
        {topic.isWeak ? <Badge tone="warning">Weak</Badge> : null}
        {topic.isStrong ? <Badge tone="success">Strong</Badge> : null}
        <span className="ml-auto text-sm text-muted">
          {topic.solved} / {topic.attempted} solved
        </span>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div
          className="h-2 flex-1 overflow-hidden rounded-pill bg-edge"
          role="progressbar"
          aria-label={`${topic.tag} solve rate`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={solvePercentage}
        >
          <div className="h-full bg-brand" style={{ width: `${solvePercentage}%` }} />
        </div>
        <span className="w-12 text-right font-mono text-sm">{solvePercentage}%</span>
      </div>
      <div
        className="mt-3 flex h-2 overflow-hidden rounded-pill bg-edge"
        aria-label={`${topic.tag} verdict shares`}
      >
        {VERDICTS.map((verdict) => (
          <span
            key={verdict.key}
            className={verdict.className}
            style={{ width: `${topic.verdictShares[verdict.key] * 100}%` }}
            title={`${verdict.label}: ${Math.round(topic.verdictShares[verdict.key] * 100)}%`}
          />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
        {VERDICTS.map((verdict) => (
          <span key={verdict.key}>
            {verdict.shortLabel} {Math.round(topic.verdictShares[verdict.key] * 100)}%
          </span>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted">
        {topic.enoughData && topic.weakness !== null
          ? `Weakness score ${topic.weakness.toFixed(2)}`
          : "Not enough data"}
      </p>
      {topic.isWeak ? (
        <Link
          to={problemHubTagLink(topic.tag)}
          className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
        >
          Practice {topic.tag} in Problem Hub
          <ArrowRight aria-hidden="true" size={16} strokeWidth={1.65} />
        </Link>
      ) : null}
    </li>
  );
}

export function AnalyticsPage() {
  const analyticsQuery = useQuery({
    queryKey: analyticsKeys.me,
    queryFn: ({ signal }) => getMyAnalytics(signal),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-3xl font-bold">Analytics</h1>
        <p className="mt-2 text-muted">
          Based on your submissions. This is an indicator, not a measure of ability.
        </p>
      </div>

      {analyticsQuery.isPending ? (
        <div className="space-y-3" aria-label="Loading analytics">
          <div className="h-24 rounded-md border border-edge bg-raised" />
          <div className="h-36 rounded-md border border-edge bg-raised" />
          <div className="h-36 rounded-md border border-edge bg-raised" />
        </div>
      ) : analyticsQuery.isError ? (
        <div className="rounded-md border border-edge bg-raised p-4">
          <p className="text-sm text-muted">We couldn't load your analytics.</p>
          <Button
            variant="secondary"
            className="mt-3"
            onClick={() => void analyticsQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-2" aria-label="Topic summary">
            <div className="rounded-md border border-edge bg-raised p-4">
              <h2 className="text-sm font-semibold text-muted">Top weak tags</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {analyticsQuery.data.weakTags.length ? (
                  analyticsQuery.data.weakTags.map((topic) => (
                    <Link
                      key={topic.tag}
                      to={problemHubTagLink(topic.tag)}
                      aria-label={`Practice weak topic ${topic.tag} in Problem Hub`}
                      className="group inline-flex min-h-[44px] items-center rounded-pill"
                    >
                      <Badge tone="warning">
                        <span className="group-hover:underline">{topic.tag}</span>
                      </Badge>
                    </Link>
                  ))
                ) : (
                  <p className="text-sm text-muted">Not enough data yet</p>
                )}
              </div>
            </div>
            <div className="rounded-md border border-edge bg-raised p-4">
              <h2 className="text-sm font-semibold text-muted">Top strong tags</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {analyticsQuery.data.strongTags.length ? (
                  analyticsQuery.data.strongTags.map((topic) => (
                    <Badge key={topic.tag} tone="success">
                      {topic.tag}
                    </Badge>
                  ))
                ) : (
                  <p className="text-sm text-muted">Not enough data yet</p>
                )}
              </div>
            </div>
          </section>

          <section aria-labelledby="topics-heading">
            <h2 id="topics-heading" className="font-heading text-xl font-bold">
              Topics
            </h2>
            {analyticsQuery.data.topics.length === 0 ? (
              <div className="mt-3 rounded-md border border-edge bg-raised p-6 text-center">
                <p className="font-semibold">No submissions yet</p>
                <p className="mt-1 text-sm text-muted">
                  Verify your handle and sync Codeforces to see topic stats.
                </p>
              </div>
            ) : (
              <ul className="mt-3 grid gap-3 lg:grid-cols-2">
                {analyticsQuery.data.topics.map((topic) => (
                  <TopicRow key={topic.tag} topic={topic} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
