import { apiFetch } from "../../services/api";

export interface VerdictShares {
  WA: number;
  TLE: number;
  RTE: number;
  MLE: number;
}

export interface TopicStats {
  tag: string;
  attempted: number;
  solved: number;
  solveRate: number;
  verdictShares: VerdictShares;
  weakness: number | null;
  isWeak: boolean;
  isStrong: boolean;
  enoughData: boolean;
}

export interface MyAnalytics {
  id: string;
  displayName: string;
  verified: boolean;
  topics: TopicStats[];
  weakTags: TopicStats[];
  strongTags: TopicStats[];
}

export function getMyAnalytics(signal?: AbortSignal): Promise<MyAnalytics> {
  return apiFetch<MyAnalytics>("/analytics/me", { signal });
}

export type ActivityVerdict = "AC" | "WA" | "TLE" | "RTE" | "MLE" | "CE" | "OTHER";

export interface ActivityItem {
  cfSubmissionId: number;
  verdict: ActivityVerdict;
  language: string;
  submittedAt: string;
  problem: {
    name: string;
    rating: number | null;
    url: string;
    contestId: number;
    index: string;
  };
}

export interface ActivityFeed {
  items: ActivityItem[];
}

export function getMyActivity(limit = 8, signal?: AbortSignal): Promise<ActivityFeed> {
  return apiFetch<ActivityFeed>(`/analytics/me/activity?limit=${limit}`, { signal });
}

export interface RatingHistoryItem {
  contestId: number;
  contestName: string;
  rank: number;
  oldRating: number;
  newRating: number;
  ratingUpdateTime: string;
}

export interface RatingHistory {
  items: RatingHistoryItem[];
}

export function getMyRatingHistory(signal?: AbortSignal): Promise<RatingHistory> {
  return apiFetch<RatingHistory>("/analytics/me/rating-history", { signal });
}
