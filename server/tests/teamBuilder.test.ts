import { randomInt, randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/database/index.js";
import { SESSION_COOKIE_NAME } from "../src/common/utils/sessionCookie.js";

const app = createApp({
  authRateLimits: {
    loginMax: 1000,
    registerMax: 1000,
    changePasswordMax: 1000,
    sleep: () => Promise.resolve(),
  },
});
const ORIGIN = "http://localhost:5173";
const RUN_ID = randomUUID();
const PASSWORD = "correct horse battery staple";
let emailCounter = 0;
let submissionCounter = 0;
const createdOwnerIds: string[] = [];
const createdProblemIds: string[] = [];

interface Account {
  id: string;
  email: string;
  cookie: string;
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

async function createAccount(label: string, displayName = label): Promise<Account> {
  emailCounter += 1;
  const email = `${RUN_ID}-${label}-${emailCounter}@example.test`;
  const register = await request(app)
    .post("/api/v1/auth/register")
    .set(mutationHeaders())
    .send({ email, password: PASSWORD, displayName });
  expect(register.status).toBe(201);
  const login = await request(app)
    .post("/api/v1/auth/login")
    .set(mutationHeaders())
    .send({ email, password: PASSWORD });
  expect(login.status).toBe(200);
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  return { id: user.id, email, cookie: sessionCookie(login) };
}

async function createOwner(label: string): Promise<Account> {
  const owner = await createAccount(label, `${label} coach`);
  createdOwnerIds.push(owner.id);
  return owner;
}

async function createGroup(owner: Account): Promise<string> {
  const response = await request(app)
    .post("/api/v1/groups")
    .set(mutationHeaders())
    .set("Cookie", owner.cookie)
    .send({ name: `${RUN_ID} team group` });
  expect(response.status).toBe(201);
  return response.body.data.id as string;
}

async function addMember(groupId: string, owner: Account, member: Account): Promise<void> {
  const response = await request(app)
    .post(`/api/v1/groups/${groupId}/members`)
    .set(mutationHeaders())
    .set("Cookie", owner.cookie)
    .send({ email: member.email });
  expect(response.status).toBe(201);
}

async function markEligible(
  member: Account,
  label: string,
  rating: number | null,
  syncStatus: "COMPLETED" | "FAILED" = "COMPLETED",
): Promise<void> {
  await prisma.user.update({
    where: { id: member.id },
    data: {
      cfHandle: `${label}-${RUN_ID}`,
      cfVerifiedAt: new Date(),
      cfRating: rating,
      lookingForTeam: true,
      lastSyncedAt: new Date(),
    },
  });
  await prisma.syncJob.create({
    data: { userId: member.id, status: syncStatus, finishedAt: new Date() },
  });
}

async function createProblem(tag: string, name: string): Promise<string> {
  const contestId = randomInt(1, 2_000_000_000);
  const problem = await prisma.problem.create({
    data: {
      cfContestId: contestId,
      cfIndex: "A",
      name,
      tags: [tag],
      url: `https://codeforces.com/problemset/problem/${contestId}/A`,
    },
  });
  createdProblemIds.push(problem.id);
  return problem.id;
}

async function addAcceptedSubmission(userId: string, problemId: string): Promise<void> {
  submissionCounter += 1;
  await prisma.submission.create({
    data: {
      userId,
      problemId,
      cfSubmissionId: submissionCounter,
      verdict: "OK",
      language: "GNU C++20",
      submittedAt: new Date(submissionCounter * 1000),
    },
  });
}

function scoreRequest(groupId: string, memberIds: readonly string[], cookie?: string) {
  let builder = request(app)
    .post(`/api/v1/groups/${groupId}/team-score`)
    .set(mutationHeaders())
    .send({ memberIds });
  if (cookie) {
    builder = builder.set("Cookie", cookie);
  }
  return builder;
}

afterAll(async () => {
  await prisma.trainingGroup.deleteMany({ where: { ownerId: { in: createdOwnerIds } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: `${RUN_ID}-` } } });
  await prisma.problem.deleteMany({ where: { id: { in: createdProblemIds } } });
  await prisma.$disconnect();
});

describe("team builder routes", () => {
  it("returns only eligible students with Analytics profiles, rating order, and null ratings last", async () => {
    const owner = await createOwner("candidates-owner");
    const high = await createAccount("candidates-high", "High Rating");
    const unrated = await createAccount("candidates-unrated", "Unrated");
    const failedSync = await createAccount("candidates-failed", "Failed Sync");
    const notLooking = await createAccount("candidates-not-looking", "Not Looking");
    const unverified = await createAccount("candidates-unverified", "Unverified");
    const groupId = await createGroup(owner);

    for (const memberAccount of [high, unrated, failedSync, notLooking, unverified]) {
      await addMember(groupId, owner, memberAccount);
    }
    await markEligible(high, "candidates-high", 1800);
    await markEligible(unrated, "candidates-unrated", null);
    await markEligible(failedSync, "candidates-failed", 2000, "FAILED");
    await markEligible(notLooking, "candidates-not-looking", 2200);
    await prisma.user.update({
      where: { id: notLooking.id },
      data: { lookingForTeam: false },
    });

    for (let index = 0; index < 3; index += 1) {
      const problemId = await createProblem("graphs", `Candidate graph ${index}`);
      await addAcceptedSubmission(high.id, problemId);
    }
    const mathProblemId = await createProblem("math", "Candidate math");
    await prisma.submission.create({
      data: {
        userId: unrated.id,
        problemId: mathProblemId,
        cfSubmissionId: 2_000_000_000,
        verdict: "WRONG_ANSWER",
        language: "GNU C++20",
        submittedAt: new Date(),
      },
    });

    const response = await request(app)
      .get(`/api/v1/groups/${groupId}/team-candidates`)
      .set("Cookie", owner.cookie);

    expect(response.status).toBe(200);
    expect(response.body.data.truncated).toBe(false);
    expect(response.body.data.candidates.map((candidate: { id: string }) => candidate.id)).toEqual([
      high.id,
      unrated.id,
    ]);
    expect(response.body.data.candidates[0]).toMatchObject({
      displayName: "High Rating",
      verified: true,
      cfRating: 1800,
      strengths: [{ tag: "graphs", strength: 0.3 }],
      weakTags: [{ tag: "graphs" }],
      strongTags: [{ tag: "graphs" }],
    });
    expect(response.body.data.candidates[1]).toMatchObject({
      displayName: "Unrated",
      cfRating: null,
      strengths: [{ tag: "math", strength: 0 }],
    });
  });

  it("scores a selected trio and returns the best suggestion with readable contributions", async () => {
    const owner = await createOwner("score-owner");
    const first = await createAccount("score-first", "First");
    const second = await createAccount("score-second", "Second");
    const third = await createAccount("score-third", "Third");
    const groupId = await createGroup(owner);

    for (const [memberAccount, label, rating, tag] of [
      [first, "score-first", 1800, "graphs"],
      [second, "score-second", 1600, "dp"],
      [third, "score-third", 1400, "math"],
    ] as const) {
      await addMember(groupId, owner, memberAccount);
      await markEligible(memberAccount, label, rating);
      const problemId = await createProblem(tag, `${label} problem`);
      await addAcceptedSubmission(memberAccount.id, problemId);
    }

    const score = await scoreRequest(groupId, [first.id, second.id, third.id], owner.cookie);
    expect(score.status).toBe(200);
    expect(score.body.data.members.map((memberAccount: { id: string }) => memberAccount.id)).toEqual([
      first.id,
      second.id,
      third.id,
    ]);
    expect(score.body.data).toMatchObject({ overlap: 0, spread: 0.4, score: 18 });
    expect(score.body.data.coverage).toBeCloseTo(0.1);
    expect(score.body.data.contributions).toEqual([
      { memberId: first.id, tag: "graphs", exclusive: true },
      { memberId: second.id, tag: "dp", exclusive: true },
      { memberId: third.id, tag: "math", exclusive: true },
    ]);
    expect(score.body.data.reason).toContain("First strengthens graphs");
    expect(score.body.data.reason).toContain("Third strengthens math");

    const suggestion = await request(app)
      .get(`/api/v1/groups/${groupId}/team-suggestion`)
      .set("Cookie", owner.cookie);
    expect(suggestion.status).toBe(200);
    expect(suggestion.body.data).toMatchObject({ sufficient: true, candidateCount: 3 });
    expect(suggestion.body.data.team.members.map((memberAccount: { id: string }) => memberAccount.id)).toEqual([
      first.id,
      second.id,
      third.id,
    ]);
    expect(suggestion.body.data.team.score).toBe(score.body.data.score);
  });

  it("returns a typed 200 response when fewer than three candidates exist", async () => {
    const owner = await createOwner("insufficient-owner");
    const first = await createAccount("insufficient-first");
    const second = await createAccount("insufficient-second");
    const groupId = await createGroup(owner);
    await addMember(groupId, owner, first);
    await addMember(groupId, owner, second);
    await markEligible(first, "insufficient-first", 1200);
    await markEligible(second, "insufficient-second", null);

    const response = await request(app)
      .get(`/api/v1/groups/${groupId}/team-suggestion`)
      .set("Cookie", owner.cookie);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: { sufficient: false, candidateCount: 2, team: null },
    });
  });

  it("rejects malformed, duplicate, unknown, and ineligible member ids", async () => {
    const owner = await createOwner("validation-owner");
    const first = await createAccount("validation-first");
    const second = await createAccount("validation-second");
    const third = await createAccount("validation-third");
    const ineligible = await createAccount("validation-ineligible");
    const groupId = await createGroup(owner);

    for (const [index, memberAccount] of [first, second, third, ineligible].entries()) {
      await addMember(groupId, owner, memberAccount);
      if (index < 3) {
        await markEligible(memberAccount, `validation-${index}`, 1500 + index);
      }
    }

    const bodies = [
      [first.id, first.id, second.id],
      [first.id, second.id],
      [first.id, second.id, randomUUID()],
      [first.id, second.id, ineligible.id],
      [first.id, second.id, "not-a-uuid"],
    ];
    for (const memberIds of bodies) {
      const response = await scoreRequest(groupId, memberIds, owner.cookie);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("requires authentication and applies owner-only 403 and existence-hiding 404 rules", async () => {
    const owner = await createOwner("authorization-owner");
    const student = await createAccount("authorization-student");
    const outsider = await createAccount("authorization-outsider");
    const groupId = await createGroup(owner);
    await addMember(groupId, owner, student);
    const memberIds = [randomUUID(), randomUUID(), randomUUID()];

    const unauthenticated = await Promise.all([
      request(app).get(`/api/v1/groups/${groupId}/team-candidates`),
      scoreRequest(groupId, memberIds),
      request(app).get(`/api/v1/groups/${groupId}/team-suggestion`),
    ]);
    expect(unauthenticated.map((response) => response.status)).toEqual([401, 401, 401]);

    for (const [account, expectedStatus] of [
      [student, 403],
      [outsider, 404],
    ] as const) {
      const responses = await Promise.all([
        request(app)
          .get(`/api/v1/groups/${groupId}/team-candidates`)
          .set("Cookie", account.cookie),
        scoreRequest(groupId, memberIds, account.cookie),
        request(app)
          .get(`/api/v1/groups/${groupId}/team-suggestion`)
          .set("Cookie", account.cookie),
      ]);
      expect(responses.map((response) => response.status)).toEqual([
        expectedStatus,
        expectedStatus,
        expectedStatus,
      ]);
    }
  });

  it("caps the sorted candidate and suggestion pool at 60 and reports truncation", async () => {
    const owner = await createOwner("cap-owner");
    const groupId = await createGroup(owner);
    await prisma.$transaction(
      Array.from({ length: 61 }, (_, index) =>
        prisma.user.create({
          data: {
            email: `${RUN_ID}-cap-${index}@example.test`,
            passwordHash: "integration-test-only",
            displayName: `Cap Candidate ${index}`,
            cfHandle: `cap-${RUN_ID}-${index}`,
            cfVerifiedAt: new Date(),
            cfRating: index === 60 ? null : 1000 + index,
            lookingForTeam: true,
            lastSyncedAt: new Date(),
            syncJobs: { create: { status: "COMPLETED", finishedAt: new Date() } },
            groupMemberships: { create: { groupId, role: "STUDENT" } },
          },
        }),
      ),
    );

    const candidates = await request(app)
      .get(`/api/v1/groups/${groupId}/team-candidates`)
      .set("Cookie", owner.cookie);
    expect(candidates.status).toBe(200);
    expect(candidates.body.data.candidates).toHaveLength(60);
    expect(candidates.body.data.truncated).toBe(true);
    expect(candidates.body.data.candidates[0].cfRating).toBe(1059);
    expect(candidates.body.data.candidates[59].cfRating).toBe(1000);

    const suggestion = await request(app)
      .get(`/api/v1/groups/${groupId}/team-suggestion`)
      .set("Cookie", owner.cookie);
    expect(suggestion.status).toBe(200);
    expect(suggestion.body.data.candidateCount).toBe(60);
    expect(suggestion.body.data.sufficient).toBe(true);
  });
});
