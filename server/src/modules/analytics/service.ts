import { prisma } from "../../database/index.js";
import { NotFoundError, UnauthorizedError } from "../../common/errors/index.js";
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
