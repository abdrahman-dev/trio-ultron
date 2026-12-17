import { prisma } from "../../database/index.js";
import { NotFoundError, UnauthorizedError } from "../../common/errors/index.js";
import type { PaginatedResult } from "../../common/utils/response.js";
import type { Prisma, Problem } from "../../generated/prisma/client.js";
import { getMyAnalytics } from "../analytics/service.js";
import { effectiveRating, recommendationScore } from "./recommendation.js";
import type { ProblemListQueryInput } from "./schemas.js";

export interface ProblemDto {
  id: string;
  cfContestId: number;
  cfIndex: string;
  name: string;
  rating: number | null;
  tags: string[];
  url: string;
}

export interface RecommendedProblemDto extends ProblemDto {
  score: number;
  matchingTags: string[];
}

export function toProblemDto(problem: Problem): ProblemDto {
  return {
    id: problem.id,
    cfContestId: problem.cfContestId,
    cfIndex: problem.cfIndex,
    name: problem.name,
    rating: problem.rating,
    tags: problem.tags,
    url: problem.url,
  };
}

export async function listProblems(
  query: ProblemListQueryInput,
): Promise<PaginatedResult<ProblemDto>> {
  const where: Prisma.ProblemWhereInput = {};

  if (query.search) {
    where.name = { contains: query.search, mode: "insensitive" };
  }
  if (query.tags && query.tags.length > 0) {
    where.tags = { hasSome: query.tags };
  }
  if (query.ratingMin !== undefined || query.ratingMax !== undefined) {
    where.rating = {
      ...(query.ratingMin !== undefined ? { gte: query.ratingMin } : {}),
      ...(query.ratingMax !== undefined ? { lte: query.ratingMax } : {}),
    };
  }

  const [problems, total] = await prisma.$transaction([
    prisma.problem.findMany({
      where,
      orderBy: [{ cfContestId: "desc" }, { cfIndex: "asc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.problem.count({ where }),
  ]);

  return {
    data: problems.map(toProblemDto),
    page: query.page,
    pageSize: query.pageSize,
    total,
  };
}

export async function getProblemDetails(id: string): Promise<ProblemDto> {
  const problem = await prisma.problem.findUnique({ where: { id } });
  if (!problem) {
    throw new NotFoundError("Problem not found");
  }
  return toProblemDto(problem);
}

export async function listProblemTags(): Promise<string[]> {
  const rows = await prisma.problem.findMany({ select: { tags: true } });
  const tags = new Set(rows.flatMap((row) => row.tags));
  return [...tags].sort((left, right) => left.localeCompare(right));
}

export async function getRecommendedProblems(
  userId: string,
  limit: number,
): Promise<RecommendedProblemDto[]> {
  const [user, analytics] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { cfRating: true } }),
    getMyAnalytics(userId),
  ]);

  if (!user) {
    throw new UnauthorizedError();
  }

  const weaknessByTag = new Map(
    analytics.weakTags.flatMap((topic) =>
      topic.weakness === null ? [] : [[topic.tag, topic.weakness] as const],
    ),
  );

  if (weaknessByTag.size === 0) {
    return [];
  }

  const rating = effectiveRating(user.cfRating);
  const candidates = await prisma.problem.findMany({
    where: {
      rating: { gte: rating - 100, lte: rating + 300 },
      tags: { hasSome: [...weaknessByTag.keys()] },
      submissions: { none: { userId, verdict: "OK" } },
    },
  });

  return candidates
    .flatMap((problem): RecommendedProblemDto[] => {
      if (problem.rating === null) {
        return [];
      }

      const matchingTags = problem.tags.filter((tag) => weaknessByTag.has(tag));
      return [{
        ...toProblemDto(problem),
        score: recommendationScore(
          problem.rating,
          rating,
          matchingTags.map((tag) => weaknessByTag.get(tag) as number),
        ),
        matchingTags,
      }];
    })
    .sort((left, right) => right.score - left.score || left.id.localeCompare(right.id))
    .slice(0, limit);
}
