import { prisma } from "../../database/index.js";
import { NotFoundError, UnauthorizedError } from "../../common/errors/index.js";
import {
  toTrioVerdict,
  type TrioVerdict,
} from "../../integrations/codeforces/verdicts.js";
import {
  computeAnalytics,
  type AnalyticsComputation,
} from "./computation.js";

export interface AnalyticsDto extends AnalyticsComputation {
  id: string;
  displayName: string;
  verified: boolean;
}

export interface UnverifiedMemberAnalyticsDto {
  id: string;
  displayName: string;
  verified: false;
}

export type CoachAnalyticsDto = AnalyticsDto | UnverifiedMemberAnalyticsDto;

async function buildAnalytics(user: {
  id: string;
  displayName: string;
  cfVerifiedAt: Date | null;
}): Promise<AnalyticsDto> {
  // One indexed read over the user's submissions; tag aggregation is linear in memory.
  const submissions = await prisma.submission.findMany({
    where: { userId: user.id },
    select: {
      problemId: true,
      verdict: true,
      problem: { select: { tags: true } },
    },
  });

  return {
    id: user.id,
    displayName: user.displayName,
    verified: user.cfVerifiedAt !== null,
    ...computeAnalytics(
      submissions.map((submission) => ({
        problemId: submission.problemId,
        verdict: submission.verdict,
        tags: submission.problem.tags,
      })),
    ),
  };
}

export async function getMyAnalytics(userId: string): Promise<AnalyticsDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, displayName: true, cfVerifiedAt: true },
  });

  if (!user) {
    throw new UnauthorizedError();
  }

  return buildAnalytics(user);
}

export interface ActivityItemDto {
  cfSubmissionId: number;
  verdict: TrioVerdict;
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

export interface ActivityFeedDto {
  items: ActivityItemDto[];
}

export async function getMyActivity(userId: string, limit: number): Promise<ActivityFeedDto> {
  const submissions = await prisma.submission.findMany({
    where: { userId },
    orderBy: [{ submittedAt: "desc" }, { cfSubmissionId: "desc" }],
    take: limit,
    select: {
      cfSubmissionId: true,
      verdict: true,
      language: true,
      submittedAt: true,
      problem: {
        select: { name: true, rating: true, url: true, cfContestId: true, cfIndex: true },
      },
    },
  });

  return {
    items: submissions.map((submission) => ({
      cfSubmissionId: submission.cfSubmissionId,
      verdict: toTrioVerdict(submission.verdict),
      language: submission.language,
      submittedAt: submission.submittedAt.toISOString(),
      problem: {
        name: submission.problem.name,
        rating: submission.problem.rating,
        url: submission.problem.url,
        contestId: submission.problem.cfContestId,
        index: submission.problem.cfIndex,
      },
    })),
  };
}

export interface RatingHistoryItemDto {
  contestId: number;
  contestName: string;
  rank: number;
  oldRating: number;
  newRating: number;
  ratingUpdateTime: string;
}

export interface RatingHistoryDto {
  items: RatingHistoryItemDto[];
}

export async function getMyRatingHistory(userId: string): Promise<RatingHistoryDto> {
  const changes = await prisma.ratingChange.findMany({
    where: { userId },
    orderBy: [{ ratingUpdateTime: "asc" }, { cfContestId: "asc" }],
    select: {
      cfContestId: true,
      contestName: true,
      rank: true,
      oldRating: true,
      newRating: true,
      ratingUpdateTime: true,
    },
  });

  return {
    items: changes.map((change) => ({
      contestId: change.cfContestId,
      contestName: change.contestName,
      rank: change.rank,
      oldRating: change.oldRating,
      newRating: change.newRating,
      ratingUpdateTime: change.ratingUpdateTime.toISOString(),
    })),
  };
}

export async function getUserAnalytics(
  actorId: string,
  targetUserId: string,
): Promise<CoachAnalyticsDto> {
  const membership = await prisma.groupMember.findFirst({
    where: {
      userId: targetUserId,
      group: { ownerId: actorId },
    },
    select: {
      user: {
        select: { id: true, displayName: true, cfVerifiedAt: true },
      },
    },
  });

  if (!membership) {
    throw new NotFoundError("User not found");
  }

  const { user } = membership;
  if (!user.cfVerifiedAt) {
    return { id: user.id, displayName: user.displayName, verified: false };
  }

  return buildAnalytics(user);
}
