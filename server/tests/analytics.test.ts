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
const createdUserIds: string[] = [];
const createdProblemIds: string[] = [];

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
  displayName = "Test Student",
): Promise<{ email: string; cookie: string; id: string }> {
  const email = testEmail(label);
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
  createdUserIds.push(user.id);
  return { email, cookie: sessionCookie(login), id: user.id };
}

async function verifyAccount(userId: string, label: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: {
      cfHandle: `${label}-${RUN_ID}`,
      cfVerifiedAt: new Date(),
    },
  });
}

async function createGroupAs(cookie: string): Promise<string> {
  const response = await request(app)
    .post("/api/v1/groups")
    .set(mutationHeaders())
    .set("Cookie", cookie)
    .send({ name: "Analytics group" });
  expect(response.status).toBe(201);
  return response.body.data.id as string;
}

async function addMember(groupId: string, cookie: string, email: string): Promise<void> {
  const response = await request(app)
    .post(`/api/v1/groups/${groupId}/members`)
    .set(mutationHeaders())
    .set("Cookie", cookie)
    .send({ email });
  expect(response.status).toBe(201);
}

async function createProblem(tags: string[], name: string): Promise<string> {
  const contestId = randomInt(1, 2_000_000_000);
  const problem = await prisma.problem.create({
    data: {
      cfContestId: contestId,
      cfIndex: "A",
      name,
      tags,
      url: `https://codeforces.com/problemset/problem/${contestId}/A`,
    },
  });
  createdProblemIds.push(problem.id);
  return problem.id;
}

async function addSubmission(
  userId: string,
  problemId: string,
  verdict: string,
): Promise<void> {
  submissionCounter += 1;
  await prisma.submission.create({
    data: {
      userId,
      problemId,
      cfSubmissionId: submissionCounter,
      verdict,
      language: "GNU C++20",
      submittedAt: new Date(submissionCounter * 1000),
    },
  });
}

afterAll(async () => {
  await prisma.trainingGroup.deleteMany({ where: { ownerId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: `${RUN_ID}-` } } });
  await prisma.problem.deleteMany({ where: { id: { in: createdProblemIds } } });
  await prisma.$disconnect();
});

describe("analytics routes", () => {
  it("returns the current user's topic stats, verdict shares, and weak/strong tags", async () => {
    const account = await createAccount("me", "Analytics Owner");
    await verifyAccount(account.id, "me");
    const graphOne = await createProblem(["graphs", "dp"], "Graph One");
    const graphTwo = await createProblem(["graphs"], "Graph Two");
    const graphThree = await createProblem(["graphs"], "Graph Three");

    await addSubmission(account.id, graphOne, "OK");
    await addSubmission(account.id, graphTwo, "WRONG_ANSWER");
    await addSubmission(account.id, graphTwo, "OK");
    await addSubmission(account.id, graphThree, "TIME_LIMIT_EXCEEDED");
    await addSubmission(account.id, graphThree, "COMPILATION_ERROR");

    const response = await request(app)
      .get("/api/v1/analytics/me")
      .set("Cookie", account.cookie);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id: account.id,
      displayName: "Analytics Owner",
      verified: true,
      weakTags: [{ tag: "graphs" }],
      strongTags: [{ tag: "graphs" }],
    });
    const graphs = response.body.data.topics.find(
      (topic: { tag: string }) => topic.tag === "graphs",
    );
    expect(graphs).toMatchObject({
      attempted: 3,
      solved: 2,
      enoughData: true,
      isWeak: true,
      isStrong: true,
      verdictShares: { WA: 1 / 2, TLE: 1 / 2, RTE: 0, MLE: 0 },
      verdictCounts: { WA: 1, TLE: 1, RTE: 0, MLE: 0, CE: 1, OTHER: 0 },
    });
    expect(graphs.solveRate).toBeCloseTo(2 / 3);
    expect(graphs.weakness).toBeCloseTo(0.6 * (1 - 2 / 3) + 0.4 * (3 / 5));
    expect(response.body.data.topics.find((topic: { tag: string }) => topic.tag === "dp")).toMatchObject({
      attempted: 1,
      solved: 1,
      weakness: null,
      enoughData: false,
      isWeak: false,
      isStrong: false,
    });
  });

  it("requires authentication for personal and coach analytics", async () => {
    const responses = await Promise.all([
      request(app).get("/api/v1/analytics/me"),
      request(app).get(`/api/v1/analytics/users/${randomUUID()}`),
    ]);

    for (const response of responses) {
      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe("UNAUTHORIZED");
    }
  });

  it("returns another group member's analytics to the group owner", async () => {
    const coach = await createAccount("coach", "Group Coach");
    const student = await createAccount("student", "Verified Student");
    await verifyAccount(student.id, "student");
    const groupId = await createGroupAs(coach.cookie);
    await addMember(groupId, coach.cookie, student.email);
    const problemId = await createProblem(["math"], "Math One");
    await addSubmission(student.id, problemId, "OK");

    const response = await request(app)
      .get(`/api/v1/analytics/users/${student.id}`)
      .set("Cookie", coach.cookie);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id: student.id,
      displayName: "Verified Student",
      verified: true,
      topics: [
        {
          tag: "math",
          attempted: 1,
          solved: 1,
          weakness: null,
          enoughData: false,
        },
      ],
      weakTags: [],
      strongTags: [],
    });
  });

  it("returns 404 when a non-coach requests another member's analytics", async () => {
    const owner = await createAccount("owner");
    const student = await createAccount("non-coach");
    const target = await createAccount("target");
    await verifyAccount(target.id, "non-coach-target");
    const groupId = await createGroupAs(owner.cookie);
    await addMember(groupId, owner.cookie, student.email);
    await addMember(groupId, owner.cookie, target.email);

    const response = await request(app)
      .get(`/api/v1/analytics/users/${target.id}`)
      .set("Cookie", student.cookie);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: { code: "NOT_FOUND", message: "User not found" } });
  });

  it("returns 404 to a coach whose different group does not contain the target", async () => {
    const firstCoach = await createAccount("first-coach");
    const secondCoach = await createAccount("second-coach");
    const target = await createAccount("other-group-target");
    await verifyAccount(target.id, "other-group-target");
    await createGroupAs(firstCoach.cookie);
    const secondGroupId = await createGroupAs(secondCoach.cookie);
    await addMember(secondGroupId, secondCoach.cookie, target.email);

    const response = await request(app)
      .get(`/api/v1/analytics/users/${target.id}`)
      .set("Cookie", firstCoach.cookie);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: { code: "NOT_FOUND", message: "User not found" } });
  });

  it("returns the current user's latest submissions newest first with normalized verdicts", async () => {
    const account = await createAccount("activity", "Activity Owner");
    const other = await createAccount("activity-other");
    const firstProblem = await createProblem(["graphs"], "Activity One");
    const secondProblem = await createProblem(["dp"], "Activity Two");

    await addSubmission(account.id, firstProblem, "OK");
    await addSubmission(account.id, secondProblem, "WRONG_ANSWER");
    await addSubmission(account.id, firstProblem, "TIME_LIMIT_EXCEEDED");
    await addSubmission(other.id, secondProblem, "OK");

    const limited = await request(app)
      .get("/api/v1/analytics/me/activity?limit=2")
      .set("Cookie", account.cookie);

    expect(limited.status).toBe(200);
    expect(limited.body.data.items).toHaveLength(2);
    expect(limited.body.data.items[0]).toMatchObject({
      verdict: "TLE",
      language: "GNU C++20",
      problem: { name: "Activity One", rating: null, index: "A" },
    });
    expect(typeof limited.body.data.items[0].submittedAt).toBe("string");
    expect(limited.body.data.items[1]).toMatchObject({
      verdict: "WA",
      problem: { name: "Activity Two" },
    });

    const all = await request(app)
      .get("/api/v1/analytics/me/activity")
      .set("Cookie", account.cookie);

    expect(all.status).toBe(200);
    expect(all.body.data.items.map((item: { verdict: string }) => item.verdict)).toEqual([
      "TLE",
      "WA",
      "AC",
    ]);
  });

  it("returns the current user's rating history oldest first", async () => {
    const account = await createAccount("rating-history");
    const other = await createAccount("rating-history-other");
    await prisma.ratingChange.createMany({
      data: [
        {
          userId: account.id,
          cfContestId: 20,
          contestName: "Round 20",
          rank: 100,
          oldRating: 1300,
          newRating: 1380,
          ratingUpdateTime: new Date("2026-02-01T00:00:00Z"),
        },
        {
          userId: account.id,
          cfContestId: 10,
          contestName: "Round 10",
          rank: 200,
          oldRating: 1200,
          newRating: 1300,
          ratingUpdateTime: new Date("2026-01-01T00:00:00Z"),
        },
        {
          userId: other.id,
          cfContestId: 10,
          contestName: "Round 10",
          rank: 1,
          oldRating: 2000,
          newRating: 2100,
          ratingUpdateTime: new Date("2025-12-01T00:00:00Z"),
        },
      ],
    });

    const response = await request(app)
      .get("/api/v1/analytics/me/rating-history")
      .set("Cookie", account.cookie);

    expect(response.status).toBe(200);
    expect(response.body.data.items.map((item: { contestId: number }) => item.contestId)).toEqual([
      10, 20,
    ]);
    expect(response.body.data.items[0]).toEqual({
      contestId: 10,
      contestName: "Round 10",
      rank: 200,
      oldRating: 1200,
      newRating: 1300,
      ratingUpdateTime: "2026-01-01T00:00:00.000Z",
    });
  });

  it("requires authentication for the rating history", async () => {
    const response = await request(app).get("/api/v1/analytics/me/rating-history");
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  it("returns an empty activity feed when the user has no submissions", async () => {
    const account = await createAccount("activity-empty");

    const response = await request(app)
      .get("/api/v1/analytics/me/activity")
      .set("Cookie", account.cookie);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { items: [] } });
  });

  it("requires authentication and a valid activity limit", async () => {
    const unauthenticated = await request(app).get("/api/v1/analytics/me/activity");
    expect(unauthenticated.status).toBe(401);
    expect(unauthenticated.body.error.code).toBe("UNAUTHORIZED");

    const account = await createAccount("activity-limit");

    for (const limit of ["0", "21", "abc"]) {
      const response = await request(app)
        .get(`/api/v1/analytics/me/activity?limit=${limit}`)
        .set("Cookie", account.cookie);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("returns only the unverified-member shape for an unverified target", async () => {
    const coach = await createAccount("unverified-coach");
    const target = await createAccount("unverified-target", "Unverified Member");
    await prisma.user.update({
      where: { id: target.id },
      data: { cfHandle: `hidden-${RUN_ID}`, cfRating: 1400 },
    });
    const groupId = await createGroupAs(coach.cookie);
    await addMember(groupId, coach.cookie, target.email);

    const response = await request(app)
      .get(`/api/v1/analytics/users/${target.id}`)
      .set("Cookie", coach.cookie);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: { id: target.id, displayName: "Unverified Member", verified: false },
    });
  });
});
