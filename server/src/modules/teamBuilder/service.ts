import { prisma } from "../../database/index.js";
import { ValidationError } from "../../common/errors/index.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { computeAnalytics, type AnalyticsComputation, type AnalyticsSubmission } from "../analytics/computation.js";
import { requireGroupOwner } from "../coaching/service.js";
import {
  calculateTeamScore,
  calculateTopicStrength,
  findBestTeam,
  type TeamScoreComputation,
  type TeamStrength,
} from "./computation.js";
import type { TeamScoreInput } from "./schemas.js";

export const TEAM_CANDIDATE_LIMIT = 60;

export interface TeamCandidateDto extends AnalyticsComputation {
  id: string;
  displayName: string;
  verified: true;
  cfHandle: string;
  cfRating: number | null;
  strengths: TeamStrength[];
}

export interface TeamCandidatesDto {
  candidates: TeamCandidateDto[];
  truncated: boolean;
}

export type TeamSuggestionDto =
  | { sufficient: false; candidateCount: number; team: null }
  | {
      sufficient: true;
      candidateCount: number;
      team: TeamScoreComputation<TeamCandidateDto>;
    };

interface EligibleUser {
  id: string;
  displayName: string;
  cfHandle: string | null;
  cfRating: number | null;
}

function eligibilityWhere(groupId: string): Prisma.UserWhereInput {
  return {
    lookingForTeam: true,
    cfVerifiedAt: { not: null },
    cfHandle: { not: null },
    syncJobs: { some: { status: "COMPLETED" } },
    groupMemberships: { some: { groupId, role: "STUDENT" } },
  };
}

async function findEligibleUsers(groupId: string, take?: number): Promise<EligibleUser[]> {
  return prisma.user.findMany({
    where: eligibilityWhere(groupId),
    select: { id: true, displayName: true, cfHandle: true, cfRating: true },
    orderBy: [{ cfRating: { sort: "desc", nulls: "last" } }, { id: "asc" }],
    ...(take === undefined ? {} : { take }),
  });
}

async function buildCandidates(users: readonly EligibleUser[]): Promise<TeamCandidateDto[]> {
  if (users.length === 0) {
    return [];
  }

  const submissions = await prisma.submission.findMany({
    where: { userId: { in: users.map((user) => user.id) } },
    select: {
      userId: true,
      problemId: true,
      verdict: true,
      problem: { select: { tags: true } },
    },
  });
  const submissionsByUser = new Map<string, AnalyticsSubmission[]>();

  for (const submission of submissions) {
    const rows = submissionsByUser.get(submission.userId) ?? [];
    rows.push({
      problemId: submission.problemId,
      verdict: submission.verdict,
      tags: submission.problem.tags,
    });
    submissionsByUser.set(submission.userId, rows);
  }

  return users.map((user) => {
    const analytics = computeAnalytics(submissionsByUser.get(user.id) ?? []);
    return {
      id: user.id,
      displayName: user.displayName,
      verified: true,
      cfHandle: user.cfHandle ?? "",
      cfRating: user.cfRating,
      ...analytics,
      strengths: analytics.topics.map((topic) => ({
        tag: topic.tag,
        strength: calculateTopicStrength(topic.attempted, topic.solveRate),
      })),
    };
  });
}

async function loadCandidatePool(groupId: string): Promise<TeamCandidatesDto> {
  const users = await findEligibleUsers(groupId, TEAM_CANDIDATE_LIMIT + 1);
  return {
    candidates: await buildCandidates(users.slice(0, TEAM_CANDIDATE_LIMIT)),
    truncated: users.length > TEAM_CANDIDATE_LIMIT,
  };
}

export async function getTeamCandidates(
  actorId: string,
  groupId: string,
): Promise<TeamCandidatesDto> {
  await requireGroupOwner(actorId, groupId);
  return loadCandidatePool(groupId);
}

export async function scoreTeam(
  actorId: string,
  groupId: string,
  input: TeamScoreInput,
): Promise<TeamScoreComputation<TeamCandidateDto>> {
  await requireGroupOwner(actorId, groupId);
  const { candidates } = await loadCandidatePool(groupId);
  const candidatesById = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  const first = candidatesById.get(input.memberIds[0]);
  const second = candidatesById.get(input.memberIds[1]);
  const third = candidatesById.get(input.memberIds[2]);

  if (!first || !second || !third) {
    throw new ValidationError("Team members must be eligible candidates from this group");
  }

  return calculateTeamScore([first, second, third]);
}

export async function suggestTeam(actorId: string, groupId: string): Promise<TeamSuggestionDto> {
  await requireGroupOwner(actorId, groupId);
  const { candidates } = await loadCandidatePool(groupId);
  const team = findBestTeam(candidates);

  if (!team) {
    return { sufficient: false, candidateCount: candidates.length, team: null };
  }

  return { sufficient: true, candidateCount: candidates.length, team };
}
