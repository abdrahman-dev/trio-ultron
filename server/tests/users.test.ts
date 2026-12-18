import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import { prisma } from "../src/database/index.js";
import { SESSION_COOKIE_NAME } from "../src/common/utils/sessionCookie.js";
import {
  runSyncJob,
  verifyHandle,
  type CodeforcesApiClient,
} from "../src/modules/users/service.js";

const app = createApp();
const ORIGIN = "http://localhost:5173";
const RUN_ID = randomUUID();
const PASSWORD = "correct horse battery staple";
const REGISTRATION_TIME = 1_234_567_890;
let emailCounter = 0;
const createdUserIds: string[] = [];
const createdContestIds: number[] = [];

function testEmail(label: string): string {
  emailCounter += 1;
  return `${RUN_ID}-${label}-${emailCounter}@example.test`;
}

function mutationHeaders(): Record<string, string> {
  return {
    "X-Requested-With": "XMLHttpRequest",
    Origin: ORIGIN,
    "Content-Type": "application/json",
  };
}

function sessionCookie(res: request.Response): string {
  const header: unknown = res.headers["set-cookie"];
  const cookies = Array.isArray(header)
    ? header.filter((value): value is string => typeof value === "string")
    : typeof header === "string"
      ? [header]
      : [];
  const cookie = cookies.find((value) => value.startsWith(`${SESSION_COOKIE_NAME}=`));

  if (!cookie) {
    throw new Error("Expected a session cookie");
  }

  return cookie.split(";")[0] ?? cookie;
}

async function createAccount(
  label: string,
): Promise<{ cookie: string; id: string; email: string }> {
  const email = testEmail(label);
  await request(app)
    .post("/api/v1/auth/register")
    .set(mutationHeaders())
    .send({ email, password: PASSWORD, displayName: "CF Tester" })
    .expect(201);
  const login = await request(app)
    .post("/api/v1/auth/login")
    .set(mutationHeaders())
    .send({ email, password: PASSWORD })
    .expect(200);
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  createdUserIds.push(user.id);
  return { cookie: sessionCookie(login), id: user.id, email };
}

let registrationCounter = 0;

async function linkHandle(
  userId: string,
  baseHandle: string,
): Promise<{ handle: string; registrationTime: number }> {
  registrationCounter += 1;
  const handle = `${baseHandle}${registrationCounter}`;
  const registrationTime = REGISTRATION_TIME + registrationCounter;
  await prisma.user.update({
    where: { id: userId },
    data: {
      cfHandle: handle,
      cfRegistrationTimeSeconds: registrationTime,
      cfVerifiedAt: new Date(),
    },
  });
  return { handle, registrationTime };
}

function contestId(): number {
  const id = 200000 + Math.floor(Math.random() * 700000);
  createdContestIds.push(id);
  return id;
}

function submissionFixture(id: number, contest: number, verdict: string, seconds: number) {
  return {
    id,
    creationTimeSeconds: seconds,
    problem: { contestId: contest, index: "A", name: `Problem ${id}`, tags: ["graphs"] },
    programmingLanguage: "GNU C++20",
    verdict,
  };
}

interface FakeCodeforces {
  profile: unknown;
  pages: unknown[][];
  ratings?: unknown[];
}

function createFakeClient(fake: FakeCodeforces): {
  client: CodeforcesApiClient;
  calls: { method: string; params?: Record<string, string | number> }[];
} {
  const calls: { method: string; params?: Record<string, string | number> }[] = [];
  const get = async (
    method: string,
    schema: { parse: (value: unknown) => unknown },
    params?: Record<string, string | number>,
  ): Promise<unknown> => {
    calls.push({ method, params });
    if (method === "user.info") {
      return schema.parse(fake.profile);
    }
    if (method === "user.rating") {
      return schema.parse(fake.ratings ?? []);
    }
    return schema.parse(fake.pages.shift() ?? []);
  };

  return { client: { get } as unknown as CodeforcesApiClient, calls };
}

beforeAll(() => {
  env.CHALLENGE_CONTEST_ID = "1920";
  env.CHALLENGE_INDEX = "A";
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: `${RUN_ID}-` } } });
  await prisma.problem.deleteMany({ where: { cfContestId: { in: createdContestIds } } });
  await prisma.$disconnect();
});

describe("users Codeforces routes", () => {
  it("requires a session on every route", async () => {
    const responses = await Promise.all([
      request(app).patch("/api/v1/users/me").set(mutationHeaders()).send({ lookingForTeam: true }),
      request(app)
        .post("/api/v1/users/me/codeforces/challenge")
        .set(mutationHeaders())
        .send({ handle: "tester" }),
      request(app).post("/api/v1/users/me/codeforces/verify").set(mutationHeaders()),
      request(app).post("/api/v1/users/me/sync").set(mutationHeaders()),
      request(app).get("/api/v1/users/me/sync/status"),
    ]);

    for (const response of responses) {
      expect(response.status).toBe(401);
    }
  });

  it("updates only the team-search preference with strict validation", async () => {
    const account = await createAccount("team-preference");

    const updated = await request(app)
      .patch("/api/v1/users/me")
      .set(mutationHeaders())
      .set("Cookie", account.cookie)
      .send({ lookingForTeam: true });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ id: account.id, lookingForTeam: true });

    const massAssignment = await request(app)
      .patch("/api/v1/users/me")
      .set(mutationHeaders())
      .set("Cookie", account.cookie)
      .send({ lookingForTeam: false, cfVerifiedAt: new Date().toISOString() });
    expect(massAssignment.status).toBe(400);

    const stored = await prisma.user.findUniqueOrThrow({ where: { id: account.id } });
    expect(stored.lookingForTeam).toBe(true);
    expect(stored.cfVerifiedAt).toBeNull();
  });

  it("updates the display name without changing other account fields", async () => {
    const account = await createAccount("profile-name");

    const updated = await request(app)
      .patch("/api/v1/users/me")
      .set(mutationHeaders())
      .set("Cookie", account.cookie)
      .send({ displayName: "  Updated Student  " });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      id: account.id,
      email: account.email,
      displayName: "Updated Student",
      lookingForTeam: false,
    });
    expect(typeof updated.body.data.createdAt).toBe("string");

    const emptyUpdate = await request(app)
      .patch("/api/v1/users/me")
      .set(mutationHeaders())
      .set("Cookie", account.cookie)
      .send({});
    expect(emptyUpdate.status).toBe(400);

    const massAssignment = await request(app)
      .patch("/api/v1/users/me")
      .set(mutationHeaders())
      .set("Cookie", account.cookie)
      .send({ displayName: "Another Student", email: "attacker@example.test" });
    expect(massAssignment.status).toBe(400);

    const stored = await prisma.user.findUniqueOrThrow({ where: { id: account.id } });
    expect(stored.displayName).toBe("Updated Student");
    expect(stored.email).toBe(account.email);
  });

  it("issues one pending challenge at a time and refuses verified accounts", async () => {
    const account = await createAccount("challenge");

    const invalid = await request(app)
      .post("/api/v1/users/me/codeforces/challenge")
      .set(mutationHeaders())
      .set("Cookie", account.cookie)
      .send({ handle: "bad handle!" });
    expect(invalid.status).toBe(400);

    const first = await request(app)
      .post("/api/v1/users/me/codeforces/challenge")
      .set(mutationHeaders())
      .set("Cookie", account.cookie)
      .send({ handle: "tester" });
    expect(first.status).toBe(201);
    expect(first.body.data).toMatchObject({ contestId: 1920, index: "A" });
    expect(first.body.data.url).toBe("https://codeforces.com/problemset/problem/1920/A");

    const second = await request(app)
      .post("/api/v1/users/me/codeforces/challenge")
      .set(mutationHeaders())
      .set("Cookie", account.cookie)
      .send({ handle: "tester2" });
    expect(second.status).toBe(201);

    const pending = await prisma.handleVerification.findMany({
      where: { userId: account.id, verifiedAt: null },
    });
    expect(pending).toHaveLength(1);
    expect(pending[0]?.cfHandle).toBe("tester2");

    await linkHandle(account.id, "tester2");
    const afterVerified = await request(app)
      .post("/api/v1/users/me/codeforces/challenge")
      .set(mutationHeaders())
      .set("Cookie", account.cookie)
      .send({ handle: "tester" });
    expect(afterVerified.status).toBe(409);
  });

  it("fails verification generically when no challenge is pending", async () => {
    const account = await createAccount("verify-none");

    const response = await request(app)
      .post("/api/v1/users/me/codeforces/verify")
      .set(mutationHeaders())
      .set("Cookie", account.cookie);
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VERIFICATION_FAILED");
  });

  it("verifies an in-window compile error and consumes the challenge", async () => {
    const account = await createAccount("verify-ok");
    const challenge = await request(app)
      .post("/api/v1/users/me/codeforces/challenge")
      .set(mutationHeaders())
      .set("Cookie", account.cookie)
      .send({ handle: "typed_handle" })
      .expect(201);
    const issuedSeconds = Math.floor(
      (new Date(challenge.body.data.expiresAt).getTime() - 5 * 60 * 1000) / 1000,
    );

    const fake = createFakeClient({
      profile: [
        {
          handle: "Canonical_Handle",
          registrationTimeSeconds: REGISTRATION_TIME + 1000,
          avatar: "stripped",
        },
      ],
      pages: [
        [
          submissionFixture(1, 1920, "COMPILATION_ERROR", issuedSeconds + 10),
          submissionFixture(2, 1920, "OK", issuedSeconds + 20),
        ],
      ],
    });

    const result = await verifyHandle(account.id, fake.client);
    expect(result).toEqual({ verified: true, handle: "Canonical_Handle" });
    expect(fake.calls.find((call) => call.method === "user.info")?.params).toMatchObject({
      checkHistoricHandles: "false",
    });

    const user = await prisma.user.findUniqueOrThrow({ where: { id: account.id } });
    expect(user.cfHandle).toBe("Canonical_Handle");
    expect(user.cfRegistrationTimeSeconds).toBe(REGISTRATION_TIME + 1000);
    expect(user.cfVerifiedAt).not.toBeNull();
    expect(
      await prisma.handleVerification.count({ where: { userId: account.id, verifiedAt: null } }),
    ).toBe(0);
  });

  it("does not verify a challenge consumed while the Codeforces check is in flight", async () => {
    const account = await createAccount("verify-race");
    const challenge = await request(app)
      .post("/api/v1/users/me/codeforces/challenge")
      .set(mutationHeaders())
      .set("Cookie", account.cookie)
      .send({ handle: "race_handle" })
      .expect(201);
    const storedChallenge = await prisma.handleVerification.findFirstOrThrow({
      where: { userId: account.id, verifiedAt: null },
    });
    const issuedSeconds = Math.floor(
      (new Date(challenge.body.data.expiresAt).getTime() - 5 * 60 * 1000) / 1000,
    );
    const client: CodeforcesApiClient = {
      get: async (method, schema) => {
        if (method === "user.status") {
          return schema.parse([
            submissionFixture(10, 1920, "COMPILATION_ERROR", issuedSeconds + 10),
          ]);
        }

        await prisma.handleVerification.update({
          where: { id: storedChallenge.id },
          data: { verifiedAt: new Date() },
        });
        return schema.parse([
          { handle: "Race_Handle", registrationTimeSeconds: REGISTRATION_TIME + 2000 },
        ]);
      },
    };

    await expect(verifyHandle(account.id, client)).rejects.toMatchObject({
      statusCode: 409,
      code: "VERIFICATION_SUPERSEDED",
    });
    const user = await prisma.user.findUniqueOrThrow({ where: { id: account.id } });
    expect(user.cfVerifiedAt).toBeNull();
    expect(user.cfHandle).toBeNull();
  });

  it("rejects a compile error on another problem or outside the window", async () => {
    const account = await createAccount("verify-bad");
    const challenge = await request(app)
      .post("/api/v1/users/me/codeforces/challenge")
      .set(mutationHeaders())
      .set("Cookie", account.cookie)
      .send({ handle: "typed_handle" })
      .expect(201);
    const expiresSeconds = Math.floor(new Date(challenge.body.data.expiresAt).getTime() / 1000);

    for (const pages of [
      [[submissionFixture(2, 1921, "COMPILATION_ERROR", expiresSeconds - 60)]],
      [[submissionFixture(3, 1920, "COMPILATION_ERROR", expiresSeconds + 60)]],
      [[submissionFixture(4, 1920, "OK", expiresSeconds - 60)]],
    ]) {
      const fake = createFakeClient({
        profile: [{ handle: "typed_handle" }],
        pages,
      });

      await expect(verifyHandle(account.id, fake.client)).rejects.toMatchObject({
        statusCode: 400,
        code: "VERIFICATION_FAILED",
      });
    }

    const user = await prisma.user.findUniqueOrThrow({ where: { id: account.id } });
    expect(user.cfVerifiedAt).toBeNull();
  });

  it("admits one sync at a time with a cooldown and reports status", async () => {
    const account = await createAccount("sync-admission");

    const unverified = await request(app)
      .post("/api/v1/users/me/sync")
      .set(mutationHeaders())
      .set("Cookie", account.cookie);
    expect(unverified.status).toBe(409);

    await linkHandle(account.id, "Tester");

    const started = await request(app)
      .post("/api/v1/users/me/sync")
      .set(mutationHeaders())
      .set("Cookie", account.cookie);
    expect(started.status).toBe(202);
    expect(started.body.data.status).toBe("QUEUED");

    const second = await request(app)
      .post("/api/v1/users/me/sync")
      .set(mutationHeaders())
      .set("Cookie", account.cookie);
    expect(second.status).toBe(429);
    expect(second.body.retryAfterSeconds).toBeGreaterThan(0);
    expect(second.headers["retry-after"]).toBe(String(second.body.retryAfterSeconds));

    const status = await request(app)
      .get("/api/v1/users/me/sync/status")
      .set("Cookie", account.cookie);
    expect(status.status).toBe(200);
    expect(status.body.data).toMatchObject({
      status: "QUEUED",
      lastSyncedAt: null,
      errorCode: null,
    });
  });

  it("stores incremental submissions, upserts problems, and stops at the last known id", async () => {
    const account = await createAccount("sync-run");
    const { handle, registrationTime } = await linkHandle(account.id, "Tester");
    const contest = contestId();

    const firstJob = await request(app)
      .post("/api/v1/users/me/sync")
      .set(mutationHeaders())
      .set("Cookie", account.cookie)
      .expect(202);

    const ratings = [
      {
        contestId: contest,
        contestName: "Round One",
        handle: "Tester",
        rank: 120,
        ratingUpdateTimeSeconds: 1000,
        oldRating: 1400,
        newRating: 1460,
      },
      {
        contestId: contest + 1,
        contestName: "Round Two",
        handle: "Tester",
        rank: 90,
        ratingUpdateTimeSeconds: 2000,
        oldRating: 1460,
        newRating: 1510,
      },
    ];
    const firstRun = createFakeClient({
      profile: [{ handle, registrationTimeSeconds: registrationTime }],
      pages: [
        [
          submissionFixture(300, contest, "OK", 1000),
          submissionFixture(299, contest, "WRONG_ANSWER", 900),
          submissionFixture(298, contest, "TESTING", 800),
        ],
      ],
      ratings,
    });
    await runSyncJob(firstJob.body.data.id, firstRun.client);

    expect(await prisma.submission.count({ where: { userId: account.id } })).toBe(2);
    expect(await prisma.ratingChange.count({ where: { userId: account.id } })).toBe(2);
    const job = await prisma.syncJob.findUniqueOrThrow({ where: { id: firstJob.body.data.id } });
    expect(job.status).toBe("COMPLETED");
    expect(job.nextFrom).toBeNull();
    const user = await prisma.user.findUniqueOrThrow({ where: { id: account.id } });
    expect(user.lastSyncedAt).not.toBeNull();
    expect(await prisma.problem.count({ where: { cfContestId: contest, cfIndex: "A" } })).toBe(1);

    const secondJob = await request(app)
      .post("/api/v1/users/me/sync")
      .set(mutationHeaders())
      .set("Cookie", account.cookie);
    // Cooldown still applies, so create the follow-up job directly.
    expect(secondJob.status).toBe(429);
    const followUp = await prisma.syncJob.create({
      data: { userId: account.id, status: "QUEUED", startedAt: new Date() },
    });

    const secondRun = createFakeClient({
      profile: [{ handle, registrationTimeSeconds: registrationTime }],
      pages: [
        [submissionFixture(301, contest, "OK", 1100), submissionFixture(300, contest, "OK", 1000)],
        [submissionFixture(100, contest, "OK", 100)],
      ],
      ratings,
    });
    await runSyncJob(followUp.id, secondRun.client);

    expect(await prisma.submission.count({ where: { userId: account.id } })).toBe(3);
    expect(await prisma.ratingChange.count({ where: { userId: account.id } })).toBe(2);
    expect(secondRun.calls.filter((call) => call.method === "user.status")).toHaveLength(1);
  });

  it("resumes a first sync without treating committed page-one rows as the cutoff", async () => {
    const account = await createAccount("sync-resume");
    const { handle, registrationTime } = await linkHandle(account.id, "Tester");
    const contest = contestId();
    const firstJob = await prisma.syncJob.create({
      data: { userId: account.id, status: "QUEUED", startedAt: new Date() },
    });
    const firstRun = createFakeClient({
      profile: [{ handle, registrationTimeSeconds: registrationTime }],
      pages: [[submissionFixture(300, contest, "OK", 1000)]],
    });
    await runSyncJob(firstJob.id, firstRun.client);

    const resumedJob = await prisma.syncJob.create({
      data: {
        userId: account.id,
        status: "QUEUED",
        startedAt: new Date(),
        nextFrom: 101,
        submissionsSeen: 100,
        submissionsStored: 1,
      },
    });
    const resumedRun = createFakeClient({
      profile: [{ handle, registrationTimeSeconds: registrationTime }],
      pages: [
        [
          submissionFixture(200, contest, "OK", 900),
          submissionFixture(199, contest, "WRONG_ANSWER", 800),
        ],
      ],
    });
    await runSyncJob(resumedJob.id, resumedRun.client);

    expect(resumedRun.calls.find((call) => call.method === "user.status")?.params).toMatchObject({
      from: 101,
    });
    expect(await prisma.submission.count({ where: { userId: account.id } })).toBe(3);
    expect(
      await prisma.submission.findMany({
        where: { userId: account.id, cfSubmissionId: { in: [199, 200] } },
      }),
    ).toHaveLength(2);
    const completed = await prisma.syncJob.findUniqueOrThrow({ where: { id: resumedJob.id } });
    expect(completed.status).toBe("COMPLETED");
  });

  it("fails a sync closed on a registration-time mismatch without touching stored data", async () => {
    const account = await createAccount("sync-mismatch");
    const { handle, registrationTime } = await linkHandle(account.id, "Tester");
    const job = await prisma.syncJob.create({
      data: { userId: account.id, status: "QUEUED", startedAt: new Date() },
    });

    const fake = createFakeClient({
      profile: [{ handle, registrationTimeSeconds: registrationTime + 1, rating: 1500 }],
      pages: [[submissionFixture(400, contestId(), "OK", 1000)]],
    });
    await runSyncJob(job.id, fake.client);

    const failed = await prisma.syncJob.findUniqueOrThrow({ where: { id: job.id } });
    expect(failed.status).toBe("FAILED");
    expect(failed.error).toBe("ACCOUNT_MISMATCH");
    expect(await prisma.submission.count({ where: { userId: account.id } })).toBe(0);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: account.id } });
    expect(user.cfRating).toBeNull();
  });
});
