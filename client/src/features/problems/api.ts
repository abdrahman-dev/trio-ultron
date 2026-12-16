import { ApiError, apiFetch } from "../../services/api";

export interface Problem {
  id: string;
  cfContestId: number;
  cfIndex: string;
  name: string;
  rating: number | null;
  tags: string[];
  url: string;
}

export interface RecommendedProblem extends Problem {
  score: number;
  matchingTags: string[];
}

export interface ProblemFilters {
  search: string;
  tags: string[];
  ratingMin: string;
  ratingMax: string;
}

export interface ProblemListResponse {
  data: Problem[];
  page: number;
  pageSize: number;
  total: number;
}

const PAGE_SIZE = 12;

export async function listProblems(
  filters: ProblemFilters,
  page: number,
  signal?: AbortSignal,
): Promise<ProblemListResponse> {
  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  const search = filters.search.trim();

  if (search) {
    params.set("search", search);
  }
  for (const tag of filters.tags) {
    params.append("tags", tag);
  }
  if (filters.ratingMin) {
    params.set("ratingMin", filters.ratingMin);
  }
  if (filters.ratingMax) {
    params.set("ratingMax", filters.ratingMax);
  }

  const response = await fetch(`/api/v1/problems?${params.toString()}`, {
    headers: { Accept: "application/json" },
    credentials: "include",
    signal,
  });

  if (!response.ok) {
    throw new ApiError(response.status, "REQUEST_FAILED", "Could not load problems");
  }

  return (await response.json()) as ProblemListResponse;
}

export function listProblemTags(signal?: AbortSignal): Promise<string[]> {
  return apiFetch<string[]>("/problems/tags", { signal });
}

export function getRecommendedProblems(signal?: AbortSignal): Promise<RecommendedProblem[]> {
  return apiFetch<RecommendedProblem[]>("/problems/recommended?limit=5", { signal });
}
