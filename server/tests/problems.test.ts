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
let contestId = randomInt(1_000_000, 1_000_000_000);
const createdProblemIds: string[] = [];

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

async function createAccount(label: string): Promise<{ email: string; cookie: string; id: string }> {
  emailCounter += 1;
  const email = `${RUN_ID}-${label}-${emailCounter}@example.test`;
  const register = await request(app)
    .post("/api/v1/auth/register")
    .set(mutationHeaders())
    .send({ email, password: PASSWORD, displayName: "Problem Tester" });
  expect(register.status).toBe(201);
  const login = await request(app)
    .post("/api/v1/auth/login")
    .set(mutationHeaders())
    .send({ email, password: PASSWORD });
  expect(login.status).toBe(200);
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  return { email, cookie: sessionCookie(login), id: user.id };
}

async function createProblem(
  name: string,
  rating: number | null,
  tags: string[],
): Promise<{ id: string; name: string; rating: number | null; tags: string[] }> {
  contestId += 1;
  const problem = await prisma.problem.create({
    data: {
      cfContestId: contestId,
      cfIndex: "A",
      name,
      rating,
      tags,
      url: `https://codeforces.com/problemset/problem/${contestId}/A`,
    },
  });
  createdProblemIds.push(problem.id);
  return problem;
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

async function addTagHistory(
  userId: string,
  tag: string,
  verdicts: string[],
): Promise<void> {
  for (let index = 0; index < verdicts.length; index += 1) {
    const problem = await createProblem(`${tag} history ${index}`, null, [tag]);
    await addSubmission(userId, problem.id, verdicts[index] as string);
  }
}

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: `${RUN_ID}-` } } });
  await prisma.problem.deleteMany({ where: { id: { in: createdProblemIds } } });
  await prisma.$disconnect();
});

describe("problem routes", () => {
  it("requires authentication on every problem endpoint", async () => {
    const responses = await Promise.all([
      request(app).get("/api/v1/problems"),
      request(app).get("/api/v1/problems/recommended"),
      request(app).get("/api/v1/problems/tags"),
      request(app).get(`/api/v1/problems/${randomUUID()}`),
    ]);

    for (const response of responses) {
      expect(response.status).toBe(401);
    }
  });

  it("searches, filters, and paginates the catalogue with deterministic metadata", async () => {
    const account = await createAccount("list");
    const graphTag = `list-graphs-${RUN_ID}`;
    const dfsTag = `list-dfs-${RUN_ID}`;
    const mathTag = `list-math-${RUN_ID}`;
    const matching = await createProblem("Graph Basics", 800, [graphTag, dfsTag]);
    await createProblem("Graph Advanced", 1200, [graphTag]);
    await createProblem("Math Start", 900, [mathTag]);
    await createProblem("Unrated Graph", null, [graphTag]);

    const defaultList = await request(app)
      .get("/api/v1/problems?pageSize=1")
      .set("Cookie", account.cookie);
    expect(defaultList.status).toBe(200);
    expect(defaultList.body).toMatchObject({ page: 1, pageSize: 1 });

    const filtered = await request(app)
      .get(`/api/v1/problems?search=graph&tags=${graphTag},${dfsTag}&ratingMin=700&ratingMax=1000`)
      .set("Cookie", account.cookie);
    expect(filtered.status).toBe(200);
    expect(filtered.body).toMatchObject({ page: 1, pageSize: 20, total: 1 });
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0]).toMatchObject({
      id: matching.id,
      name: "Graph Basics",
      rating: 800,
      tags: [graphTag, dfsTag],
    });

    const firstPage = await request(app)
      .get(`/api/v1/problems?tags=${graphTag}&page=1&pageSize=2`)
      .set("Cookie", account.cookie);
    const secondPage = await request(app)
      .get(`/api/v1/problems?tags=${graphTag}&page=2&pageSize=2`)
      .set("Cookie", account.cookie);
    expect(firstPage.body).toMatchObject({ page: 1, pageSize: 2, total: 3 });
    expect(secondPage.body).toMatchObject({ page: 2, pageSize: 2, total: 3 });
    expect(firstPage.body.data).toHaveLength(2);
    expect(secondPage.body.data).toHaveLength(1);

    const repeatedTags = await request(app)
      .get(`/api/v1/problems?tags=${graphTag}&tags=${mathTag}`)
      .set("Cookie", account.cookie);
    expect(repeatedTags.body.total).toBe(4);
  });

  it("validates all list query bounds and cross-field rating rules", async () => {
    const account = await createAccount("validation");
    const longSearch = "a".repeat(201);
    const queries = [
      "page=0",
      "page=1001",
      "pageSize=101",
      `search=${longSearch}`,
      "ratingMin=1000&ratingMax=900",
      "sort=name",
    ];

    for (const query of queries) {
      const response = await request(app)
        .get(`/api/v1/problems?${query}`)
        .set("Cookie", account.cookie);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("returns problem details and hides nonexistent ids with 404", async () => {
    const account = await createAccount("details");
    const problem = await createProblem("Detail Problem", 1400, ["greedy"]);

    const found = await request(app)
      .get(`/api/v1/problems/${problem.id}`)
      .set("Cookie", account.cookie);
    expect(found.status).toBe(200);
    expect(found.body.data).toMatchObject({
      id: problem.id,
      cfContestId: contestId,
      cfIndex: "A",
      name: "Detail Problem",
      rating: 1400,
      tags: ["greedy"],
    });

    const missing = await request(app)
      .get(`/api/v1/problems/${randomUUID()}`)
      .set("Cookie", account.cookie);
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ error: { code: "NOT_FOUND", message: "Problem not found" } });
  });

  it("returns a sorted unique tag list", async () => {
    const account = await createAccount("tags");
    await createProblem("Tags One", 800, ["graphs", "dfs"]);
    await createProblem("Tags Two", 900, ["math", "graphs"]);

    const response = await request(app)
      .get("/api/v1/problems/tags")
      .set("Cookie", account.cookie);
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([...new Set(response.body.data)].sort((a, b) => a.localeCompare(b)));
    expect(response.body.data).toEqual(expect.arrayContaining(["dfs", "graphs", "math"]));
  });

  it("returns no recommendations before the user has enough weak-tag data", async () => {
    const account = await createAccount("no-recommendations");
    await createProblem("Candidate", 900, ["graphs"]);

    const response = await request(app)
      .get("/api/v1/problems/recommended")
      .set("Cookie", account.cookie);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: [] });
  });

  it("applies the exact weakness and rating formula, top-three tags, and unsolved filter", async () => {
    const account = await createAccount("recommended");
    const graphTag = `recommended-graphs-${RUN_ID}`;
    const dpTag = `recommended-dp-${RUN_ID}`;
    const greedyTag = `recommended-greedy-${RUN_ID}`;
    const mathTag = `recommended-math-${RUN_ID}`;
    await prisma.user.update({ where: { id: account.id }, data: { cfRating: 1200 } });
    await addTagHistory(account.id, graphTag, ["WRONG_ANSWER", "WRONG_ANSWER", "WRONG_ANSWER"]);
    await addTagHistory(account.id, dpTag, ["OK", "WRONG_ANSWER", "WRONG_ANSWER"]);
    await addTagHistory(account.id, greedyTag, ["OK", "OK", "WRONG_ANSWER"]);
    await addTagHistory(account.id, mathTag, ["OK", "OK", "OK"]);

    const bothWeak = await createProblem("Both Weak", 1300, [graphTag, dpTag]);
    const dpGreedy = await createProblem("DP Greedy", 1300, [dpTag, greedyTag]);
    const graphOne = await createProblem("Graph One", 1300, [graphTag]);
    const graphTwo = await createProblem("Graph Two", 1300, [graphTag]);
    const upperBound = await createProblem("Upper Bound", 1500, [graphTag]);
    await createProblem("Strong Only", 1300, [mathTag]);
    await createProblem("Too Low", 1000, [graphTag]);
    await createProblem("No Rating", null, [graphTag]);
    const solved = await createProblem("Already Solved", 1300, [graphTag]);
    await addSubmission(account.id, solved.id, "OK");

    const response = await request(app)
      .get("/api/v1/problems/recommended?limit=10")
      .set("Cookie", account.cookie);
    expect(response.status).toBe(200);
    const tiedGraphIds = [graphOne.id, graphTwo.id].sort((left, right) => left.localeCompare(right));
    expect(response.body.data.map((problem: { id: string }) => problem.id)).toEqual([
      bothWeak.id,
      dpGreedy.id,
      ...tiedGraphIds,
      upperBound.id,
    ]);
    expect(response.body.data[0]).toMatchObject({ matchingTags: [graphTag, dpTag] });
    expect(response.body.data[0].score).toBeCloseTo(0.75 + 2 / 3);
    expect(response.body.data[1].score).toBeCloseTo(1);
    expect(response.body.data[2].score).toBeCloseTo(0.75);
    expect(response.body.data[4].score).toBeCloseTo(-0.25);
  });
});
