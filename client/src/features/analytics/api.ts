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
