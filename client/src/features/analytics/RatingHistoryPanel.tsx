import { useQuery } from "@tanstack/react-query";
import { CircleAlert, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { formatDate } from "../../lib/format";
import { useAuth } from "../auth/AuthContext";
import { analyticsKeys } from "./analyticsKeys";
import { getMyRatingHistory, type RatingHistoryItem } from "./api";

const CHART_WIDTH = 640;
const CHART_HEIGHT = 210;
const PADDING = { top: 18, right: 16, bottom: 28, left: 44 };

interface ChartPoint {
  x: number;
  y: number;
  item: RatingHistoryItem;
}

function toPoints(items: RatingHistoryItem[]): { points: ChartPoint[]; min: number; max: number } {
  const ratings = items.flatMap((item) => [item.oldRating, item.newRating]);
  const min = Math.min(...ratings);
  const max = Math.max(...ratings);
  const span = Math.max(max - min, 1);
  const innerWidth = CHART_WIDTH - PADDING.left - PADDING.right;
  const innerHeight = CHART_HEIGHT - PADDING.top - PADDING.bottom;
  const step = items.length > 1 ? innerWidth / (items.length - 1) : 0;

  const points = items.map((item, index) => ({
    x: PADDING.left + index * step,
    y: PADDING.top + innerHeight - ((item.newRating - min) / span) * innerHeight,
    item,
  }));

  return { points, min, max };
}

function shortDate(iso: string): string {
  return new Intl.DateTimeFormat("en", { month: "short", year: "2-digit" }).format(
    new Date(iso),
  );
}

function deltaTone(delta: number): "success" | "danger" | "neutral" {
  if (delta > 0) {
    return "success";
  }

  if (delta < 0) {
    return "danger";
  }

  return "neutral";
}

export function RatingHistoryPanel() {
  const { user } = useAuth();
  const verified = user?.cfVerified ?? false;
  const historyQuery = useQuery({
    queryKey: analyticsKeys.ratingHistory,
    queryFn: ({ signal }) => getMyRatingHistory(signal),
    enabled: verified,
  });

  const items = historyQuery.data?.items ?? [];
  const latest = items.at(-1);
  const { points, min, max } = items.length > 0 ? toPoints(items) : { points: [], min: 0, max: 0 };
  const linePath = points.map((point) => `${point.x},${point.y}`).join(" ");
  const baseline = CHART_HEIGHT - PADDING.bottom;
  const firstPoint = points[0];
  const lastPoint = points.at(-1);
  const areaPath =
    firstPoint && lastPoint
      ? `M ${firstPoint.x} ${baseline} L ${points
          .map((point) => `${point.x} ${point.y}`)
          .join(" L ")} L ${lastPoint.x} ${baseline} Z`
      : "";
  const recent = items.slice(-5).reverse();

  return (
    <section id="rating-history" aria-labelledby="rating-history-heading" className="panel">
      <div className="panel-head">
        <div>
          <h2 id="rating-history-heading" className="panel-title">
            Rating history
          </h2>
          <p className="panel-note">Your Codeforces rating after each rated contest.</p>
        </div>
        {latest ? <Badge tone="brand">Current {latest.newRating}</Badge> : null}
      </div>
      <div className="panel-body">
        {!verified ? (
          <div className="empty-state">
            <span className="empty-state-icon">
              <TrendingUp aria-hidden="true" size={24} strokeWidth={1.65} />
            </span>
            <p className="empty-state-title">Codeforces not connected</p>
            <p className="empty-state-text">
              Verify your handle to import your contest rating history.
            </p>
            <Link to="/codeforces" className="link-button empty-state-action">
              Connect Codeforces
            </Link>
          </div>
        ) : historyQuery.isPending ? (
          <div role="status" aria-live="polite" className="space-y-2">
            <span className="sr-only">Loading rating history</span>
            <div aria-hidden="true" className="skeleton h-52" />
          </div>
        ) : historyQuery.isError ? (
          <div className="inset">
            <p className="flex items-center gap-2 text-sm text-muted">
              <CircleAlert
                aria-hidden="true"
                size={18}
                strokeWidth={1.65}
                className="shrink-0 text-danger"
              />
              We couldn&apos;t load your rating history.
            </p>
            <Button variant="secondary" className="mt-3" onClick={() => void historyQuery.refetch()}>
              Try again
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <span className="empty-state-icon">
              <TrendingUp aria-hidden="true" size={24} strokeWidth={1.65} />
            </span>
            <p className="empty-state-title">No rated contests yet</p>
            <p className="empty-state-text">
              After your next Codeforces sync, your contest ratings will appear here.
            </p>
          </div>
        ) : (
          <>
            <svg
              className="rating-chart"
              viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
              role="img"
              aria-label={`Rating history across ${items.length} rated contest${items.length === 1 ? "" : "s"}, from ${items[0]?.oldRating} to ${latest?.newRating}, lowest ${min}, highest ${max}.`}
            >
              {[0, 0.5, 1].map((ratio) => {
                const rating = Math.round(max - (max - min) * ratio);
                const y =
                  PADDING.top + (CHART_HEIGHT - PADDING.top - PADDING.bottom) * ratio;
                return (
                  <g key={ratio}>
                    <line
                      x1={PADDING.left}
                      x2={CHART_WIDTH - PADDING.right}
                      y1={y}
                      y2={y}
                      className="rating-chart-grid"
                    />
                    <text x={PADDING.left - 8} y={y + 4} textAnchor="end" className="rating-chart-label">
                      {rating}
                    </text>
                  </g>
                );
              })}
              {areaPath ? <path d={areaPath} className="rating-chart-area" /> : null}
              {points.length > 1 ? (
                <polyline points={linePath} className="rating-chart-line" />
              ) : null}
              {points.map((point) => (
                <circle key={point.item.contestId} cx={point.x} cy={point.y} r={3.5} className="rating-chart-point">
                  <title>
                    {point.item.contestName}: {point.item.newRating} ({shortDate(point.item.ratingUpdateTime)})
                  </title>
                </circle>
              ))}
              <text x={PADDING.left} y={CHART_HEIGHT - 8} className="rating-chart-label">
                {shortDate(items[0]?.ratingUpdateTime ?? "")}
              </text>
              <text
                x={CHART_WIDTH - PADDING.right}
                y={CHART_HEIGHT - 8}
                textAnchor="end"
                className="rating-chart-label"
              >
                {shortDate(latest?.ratingUpdateTime ?? "")}
              </text>
            </svg>

            <ul className="mt-4 space-y-2">
              {recent.map((item) => {
                const delta = item.newRating - item.oldRating;
                return (
                  <li
                    key={item.contestId}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--edge-soft)] pt-2 text-sm"
                  >
                    <span className="min-w-0 flex-1 truncate font-semibold">{item.contestName}</span>
                    <span className="text-muted">{formatDate(item.ratingUpdateTime)}</span>
                    <span className="font-mono text-xs text-muted">#{item.rank}</span>
                    <Badge tone={deltaTone(delta)}>
                      {delta > 0 ? `+${delta}` : delta}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
