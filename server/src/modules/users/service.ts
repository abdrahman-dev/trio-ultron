import { z } from "zod";
import { prisma } from "../../database/index.js";
import { env } from "../../config/env.js";
import {
  AppError,
  ConflictError,
  TooManyRequestsError,
  UnauthorizedError,
} from "../../common/errors/index.js";
import { codeforces } from "../../integrations/codeforces/client.js";
import {
  CFBadResponse,
  CFRateLimited,
  CFUnavailable,
} from "../../integrations/codeforces/errors.js";
import {
  cfUserInfoResultSchema,
  cfUserRatingResultSchema,
  cfUserStatusResultSchema,
  type CFSubmission,
} from "../../integrations/codeforces/schemas.js";
import { toUserDto, type UserDto } from "../auth/service.js";
import type { ChallengeInput, UpdateProfileInput } from "./schemas.js";

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const RECENT_SUBMISSIONS_WINDOW = 100;

const SYNC_PAGE_SIZE = 100;
const SYNC_MAX_PAGES_PER_RUN = 1000;
const GLOBAL_QUEUED_JOB_CAP = 50;
const SYNC_POLL_INTERVAL_MS = 2000;

const VERIFY_FAILURE_MESSAGE =
  "We couldn't verify your handle yet. Make sure you submitted a non-compiling solution to the challenge problem, then try again.";
const CODEFORCES_UNAVAILABLE_MESSAGE =
  "Codeforces is unreachable right now. Try again in a moment.";
const HANDLE_UNAVAILABLE_MESSAGE = "This Codeforces handle is linked to another Trio account.";
const CHALLENGE_SUPERSEDED_MESSAGE =
  "This verification challenge is no longer active. Start again with a new challenge.";

export async function updateProfile(userId: string, input: UpdateProfileInput): Promise<UserDto> {
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      displayName: input.displayName,
      lookingForTeam: input.lookingForTeam,
    },
  });

  return toUserDto(user);
}

export interface CodeforcesApiClient {
  get<T>(
    method: string,
    schema: z.ZodType<T>,
    params?: Record<string, string | number>,
  ): Promise<T>;
}

export interface ChallengeDto {
  contestId: number;
  index: string;
  url: string;
  expiresAt: string;
}

export interface SyncStartedDto {
  id: string;
  status: "QUEUED";
}

export type SyncStatusValue = "IDLE" | "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED";

export interface SyncStatusDto {
  status: SyncStatusValue;
  lastSyncedAt: string | null;
  retryAfterSeconds: number;
  errorCode: string | null;
}

export async function issueChallenge(userId: string, input: ChallengeInput): Promise<ChallengeDto> {
  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) {
    throw new UnauthorizedError();
  }

  if (user.cfVerifiedAt) {
    throw new ConflictError("Your Codeforces handle is already verified.");
  }

  const contestId = Number(env.CHALLENGE_CONTEST_ID);
  const problemIndex = env.CHALLENGE_INDEX;

  if (!Number.isInteger(contestId) || contestId <= 0 || problemIndex.length === 0) {
    throw new AppError(
      503,
      "VERIFICATION_UNAVAILABLE",
      "Handle verification is not available right now.",
    );
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + CHALLENGE_TTL_MS);

  const challenge = await prisma.$transaction(async (tx) => {
    // A new challenge supersedes every previous pending one (TECH section 4.1).
    await tx.handleVerification.deleteMany({ where: { userId, verifiedAt: null } });

    return tx.handleVerification.create({
      data: {
        userId,
        cfHandle: input.handle,
        contestId,
        problemIndex,
        issuedAt: now,
        expiresAt,
      },
    });
  });

  return {
    contestId: challenge.contestId,
    index: challenge.problemIndex,
    url: `https://codeforces.com/problemset/problem/${challenge.contestId}/${challenge.problemIndex}`,
    expiresAt: challenge.expiresAt.toISOString(),
  };
}

export async function verifyHandle(
  userId: string,
  client: CodeforcesApiClient = codeforces,
): Promise<{ verified: true; handle: string }> {
  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) {
    throw new UnauthorizedError();
  }

  if (user.cfVerifiedAt) {
    throw new ConflictError("Your Codeforces handle is already verified.");
  }

  const challenge = await prisma.handleVerification.findFirst({
    where: { userId, verifiedAt: null },
    orderBy: { issuedAt: "desc" },
  });

  if (!challenge) {
    throw new AppError(400, "VERIFICATION_FAILED", VERIFY_FAILURE_MESSAGE);
  }

  let submissions: CFSubmission[];

  try {
    submissions = await client.get("user.status", cfUserStatusResultSchema, {
      handle: challenge.cfHandle,
      from: 1,
      count: RECENT_SUBMISSIONS_WINDOW,
    });
  } catch (error) {
    if (error instanceof CFUnavailable || error instanceof CFRateLimited) {
      throw new AppError(503, "CODEFORCES_UNAVAILABLE", CODEFORCES_UNAVAILABLE_MESSAGE);
    }

    throw new AppError(400, "VERIFICATION_FAILED", VERIFY_FAILURE_MESSAGE);
  }

  // D1: the submission timestamp decides, so a check after expiry still accepts
  // an in-window compile error.
  const issuedSeconds = Math.floor(challenge.issuedAt.getTime() / 1000);
  const expiresSeconds = Math.floor(challenge.expiresAt.getTime() / 1000);
  const compileErrorFound = submissions.some(
    (submission) =>
      submission.problem.contestId === challenge.contestId &&
      submission.problem.index === challenge.problemIndex &&
      submission.verdict === "COMPILATION_ERROR" &&
      submission.creationTimeSeconds >= issuedSeconds &&
      submission.creationTimeSeconds <= expiresSeconds,
  );

  if (!compileErrorFound) {
    throw new AppError(400, "VERIFICATION_FAILED", VERIFY_FAILURE_MESSAGE);
  }

  let profile;

  try {
    profile = await client.get("user.info", cfUserInfoResultSchema, {
      handles: challenge.cfHandle,
      checkHistoricHandles: "false",
    });
  } catch (error) {
    if (error instanceof CFUnavailable || error instanceof CFRateLimited) {
      throw new AppError(503, "CODEFORCES_UNAVAILABLE", CODEFORCES_UNAVAILABLE_MESSAGE);
    }

    throw new AppError(400, "VERIFICATION_FAILED", VERIFY_FAILURE_MESSAGE);
  }

  const cfUser = profile[0];

  if (!cfUser) {
    throw new AppError(400, "VERIFICATION_FAILED", VERIFY_FAILURE_MESSAGE);
  }

  const canonicalHandle = cfUser.handle;
  const registrationTime = cfUser.registrationTimeSeconds ?? null;

  const conflictingUser = await prisma.user.findFirst({
    where: {
      id: { not: userId },
      cfVerifiedAt: { not: null },
      OR: [
        { cfHandle: { equals: canonicalHandle, mode: "insensitive" } },
        ...(registrationTime !== null ? [{ cfRegistrationTimeSeconds: registrationTime }] : []),
      ],
    },
    select: { id: true },
  });

  if (conflictingUser) {
    console.warn("Security event: Codeforces handle already held by another account", {
      userId,
      conflictingUserId: conflictingUser.id,
    });
    throw new AppError(409, "HANDLE_UNAVAILABLE", HANDLE_UNAVAILABLE_MESSAGE);
  }

  const now = new Date();

  try {
    await prisma.$transaction(async (tx) => {
      const consumed = await tx.handleVerification.updateMany({
        where: { id: challenge.id, verifiedAt: null },
        data: { verifiedAt: now },
      });

      if (consumed.count !== 1) {
        throw new AppError(409, "VERIFICATION_SUPERSEDED", CHALLENGE_SUPERSEDED_MESSAGE);
      }

      await tx.user.update({
        where: { id: userId },
        data: {
          cfHandle: canonicalHandle,
          cfRegistrationTimeSeconds: registrationTime,
          cfVerifiedAt: now,
        },
      });
    });
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      (error as { code?: unknown }).code === "P2002"
    ) {
      console.warn("Security event: Codeforces handle uniqueness conflict", { userId });
      throw new AppError(409, "HANDLE_UNAVAILABLE", HANDLE_UNAVAILABLE_MESSAGE);
    }

    throw error;
  }

  return { verified: true, handle: canonicalHandle };
}

function cooldownRemainingMs(lastAttemptAt: Date | null, now: Date): number {
  if (!lastAttemptAt) {
    return 0;
  }

  const elapsedMs = now.getTime() - lastAttemptAt.getTime();
  return Math.max(0, env.SYNC_COOLDOWN_SECONDS * 1000 - elapsedMs);
}

export async function startSync(userId: string): Promise<SyncStartedDto> {
  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) {
    throw new UnauthorizedError();
  }

  if (!user.cfVerifiedAt || !user.cfHandle) {
    throw new ConflictError("Verify your Codeforces handle before syncing.");
  }

  const now = new Date();
  const latestJob = await prisma.syncJob.findFirst({
    where: { userId },
    orderBy: { startedAt: "desc" },
  });

  if (latestJob && (latestJob.status === "QUEUED" || latestJob.status === "RUNNING")) {
    throw new TooManyRequestsError("A sync is already in progress.", 15);
  }

  const remainingMs = cooldownRemainingMs(latestJob?.startedAt ?? null, now);

  if (remainingMs > 0) {
    throw new TooManyRequestsError(
      "Sync is cooling down.",
      Math.max(1, Math.ceil(remainingMs / 1000)),
    );
  }

  const queuedJobs = await prisma.syncJob.count({ where: { status: "QUEUED" } });

  if (queuedJobs >= GLOBAL_QUEUED_JOB_CAP) {
    throw new TooManyRequestsError("The sync queue is full.", 60);
  }

  // Resume an interrupted first sync from its cursor (D2).
  const resumeFrom = latestJob?.status === "FAILED" ? latestJob.nextFrom : null;

  const job = await prisma.syncJob.create({
    data: { userId, status: "QUEUED", nextFrom: resumeFrom, startedAt: now },
  });

  return { id: job.id, status: "QUEUED" };
}

export async function getSyncStatus(userId: string): Promise<SyncStatusDto> {
  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) {
    throw new UnauthorizedError();
  }

  const latestJob = await prisma.syncJob.findFirst({
    where: { userId },
    orderBy: { startedAt: "desc" },
  });

  const remainingMs = cooldownRemainingMs(latestJob?.startedAt ?? null, new Date());

  return {
    status: latestJob?.status ?? "IDLE",
    lastSyncedAt: user.lastSyncedAt ? user.lastSyncedAt.toISOString() : null,
    retryAfterSeconds: Math.ceil(remainingMs / 1000),
    errorCode: latestJob?.status === "FAILED" ? latestJob.error : null,
  };
}

function isFinalVerdict(verdict: string | undefined): verdict is string {
  return verdict !== undefined && verdict !== "TESTING" && verdict !== "SUBMITTED";
}

async function failSyncJob(jobId: string, errorCode: string): Promise<void> {
  await prisma.syncJob.update({
    where: { id: jobId },
    data: { status: "FAILED", finishedAt: new Date(), error: errorCode },
  });
}

async function syncRatingHistory(
  client: CodeforcesApiClient,
  userId: string,
  handle: string,
): Promise<void> {
  // One extra paced call per sync; upserts keep reruns idempotent.
  const changes = await client.get("user.rating", cfUserRatingResultSchema, { handle });

  if (changes.length === 0) {
    return;
  }

  await prisma.$transaction(
    changes.map((change) =>
      prisma.ratingChange.upsert({
        where: {
          userId_cfContestId: { userId, cfContestId: change.contestId },
        },
        create: {
          userId,
          cfContestId: change.contestId,
          contestName: change.contestName,
          rank: change.rank,
          oldRating: change.oldRating,
          newRating: change.newRating,
          ratingUpdateTime: new Date(change.ratingUpdateTimeSeconds * 1000),
        },
        update: {
          contestName: change.contestName,
          rank: change.rank,
          oldRating: change.oldRating,
          newRating: change.newRating,
          ratingUpdateTime: new Date(change.ratingUpdateTimeSeconds * 1000),
        },
      }),
    ),
  );
}

export async function runSyncJob(
  jobId: string,
  client: CodeforcesApiClient = codeforces,
): Promise<void> {
  const job = await prisma.syncJob.findUnique({
    where: { id: jobId },
    include: { user: true },
  });

  if (!job || job.status !== "QUEUED") {
    return;
  }

  await prisma.syncJob.update({ where: { id: jobId }, data: { status: "RUNNING" } });

  const user = job.user;
  let seen = job.submissionsSeen;
  let stored = job.submissionsStored;

  try {
    if (!user.cfHandle || !user.cfVerifiedAt) {
      await failSyncJob(jobId, "HANDLE_NOT_VERIFIED");
      return;
    }

    const profile = await client.get("user.info", cfUserInfoResultSchema, {
      handles: user.cfHandle,
      checkHistoricHandles: "false",
    });
    const cfUser = profile[0];

    if (!cfUser) {
      await failSyncJob(jobId, "CODEFORCES_UNAVAILABLE");
      return;
    }

    // SEC-5.3: fail closed on a positive registration-time mismatch.
    if (
      cfUser.registrationTimeSeconds !== undefined &&
      user.cfRegistrationTimeSeconds !== null &&
      cfUser.registrationTimeSeconds !== user.cfRegistrationTimeSeconds
    ) {
      console.warn("Security event: Codeforces registration time mismatch", {
        userId: user.id,
      });
      await failSyncJob(jobId, "ACCOUNT_MISMATCH");
      return;
    }

    if (cfUser.handle.toLowerCase() !== user.cfHandle.toLowerCase()) {
      console.warn("Security event: Codeforces handle rename detected", { userId: user.id });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        cfRating: cfUser.rating ?? null,
        cfMaxRating: cfUser.maxRating ?? null,
        cfRank: cfUser.rank ?? null,
      },
    });

    await syncRatingHistory(client, user.id, user.cfHandle);

    // A resumed cursor points into older history, so rows committed on page one
    // must not become the incremental cutoff for the remaining pages.
    const highestStored =
      job.nextFrom === null
        ? await prisma.submission.findFirst({
            where: { userId: user.id },
            orderBy: { cfSubmissionId: "desc" },
            select: { cfSubmissionId: true },
          })
        : null;
    const lastKnownId = highestStored?.cfSubmissionId ?? null;

    let from = job.nextFrom ?? 1;

    for (let pageNumber = 0; pageNumber < SYNC_MAX_PAGES_PER_RUN; pageNumber += 1) {
      const page = await client.get("user.status", cfUserStatusResultSchema, {
        handle: user.cfHandle,
        from,
        count: SYNC_PAGE_SIZE,
      });

      if (page.length === 0) {
        break;
      }

      let reachedKnownId = false;
      const storable: CFSubmission[] = [];

      for (const submission of page) {
        seen += 1;

        if (lastKnownId !== null && submission.id <= lastKnownId) {
          reachedKnownId = true;
          continue;
        }

        if (!isFinalVerdict(submission.verdict)) {
          continue;
        }

        if (submission.problem.contestId === undefined) {
          console.warn("Skipping Codeforces submission without contestId", {
            userId: user.id,
            submissionId: submission.id,
          });
          continue;
        }

        storable.push(submission);
      }

      await prisma.$transaction(async (tx) => {
        for (const submission of storable) {
          const problem = submission.problem;
          const contestId = problem.contestId as number;

          const problemRow = await tx.problem.upsert({
            where: {
              cfContestId_cfIndex: { cfContestId: contestId, cfIndex: problem.index },
            },
            create: {
              cfContestId: contestId,
              cfIndex: problem.index,
              name: problem.name,
              rating: problem.rating ?? null,
              tags: problem.tags,
              url: `https://codeforces.com/problemset/problem/${contestId}/${problem.index}`,
            },
            update: {
              name: problem.name,
              rating: problem.rating ?? null,
              tags: problem.tags,
            },
          });

          await tx.submission.upsert({
            where: {
              userId_cfSubmissionId: { userId: user.id, cfSubmissionId: submission.id },
            },
            create: {
              userId: user.id,
              problemId: problemRow.id,
              cfSubmissionId: submission.id,
              verdict: submission.verdict as string,
              language: submission.programmingLanguage,
              submittedAt: new Date(submission.creationTimeSeconds * 1000),
            },
            update: {},
          });
          stored += 1;
        }

        await tx.syncJob.update({
          where: { id: jobId },
          data: {
            nextFrom: from + SYNC_PAGE_SIZE,
            submissionsSeen: seen,
            submissionsStored: stored,
          },
        });
      });

      if (reachedKnownId && from === 1) {
        break;
      }

      if (page.length < SYNC_PAGE_SIZE) {
        break;
      }

      from += SYNC_PAGE_SIZE;
    }

    await prisma.$transaction([
      prisma.syncJob.update({
        where: { id: jobId },
        data: {
          status: "COMPLETED",
          finishedAt: new Date(),
          nextFrom: null,
          error: null,
          submissionsSeen: seen,
          submissionsStored: stored,
        },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: { lastSyncedAt: new Date() },
      }),
    ]);
  } catch (error) {
    const errorCode =
      error instanceof CFUnavailable || error instanceof CFRateLimited
        ? "CODEFORCES_UNAVAILABLE"
        : error instanceof CFBadResponse
          ? "SYNC_FAILED"
          : "SYNC_FAILED";
    console.error("Sync job failed", { jobId, errorCode });
    await failSyncJob(jobId, errorCode);
  }
}

let workerTimer: NodeJS.Timeout | null = null;
let processing = false;

async function processNextSyncJob(): Promise<void> {
  if (processing) {
    return;
  }

  processing = true;

  try {
    const job = await prisma.syncJob.findFirst({
      where: { status: "QUEUED" },
      orderBy: { startedAt: "asc" },
      select: { id: true },
    });

    if (job) {
      await runSyncJob(job.id);
    }
  } catch (error) {
    console.error("Sync worker error", error);
  } finally {
    processing = false;
  }
}

export async function startSyncWorker(): Promise<void> {
  if (workerTimer) {
    return;
  }

  // Jobs interrupted by a restart resume from their cursor (D2).
  await prisma.syncJob.updateMany({
    where: { status: "RUNNING" },
    data: { status: "QUEUED" },
  });

  workerTimer = setInterval(() => {
    void processNextSyncJob();
  }, SYNC_POLL_INTERVAL_MS);
  workerTimer.unref();
  void processNextSyncJob();
}

export function stopSyncWorker(): void {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
}
