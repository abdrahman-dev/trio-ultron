import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import { prisma } from "../src/database/index.js";
import { SESSION_COOKIE_NAME } from "../src/common/utils/sessionCookie.js";

const app = createApp({
  userRateLimits: {
    challengeMax: 2,
    challengeWindowSeconds: 60,
    verifyMax: 2,
    verifyWindowSeconds: 60,
  },
});
const RUN_ID = randomUUID();
const PASSWORD = "correct horse battery staple";
let accountNumber = 0;

function mutationHeaders(): Record<string, string> {
  return {
    "X-Requested-With": "XMLHttpRequest",
    Origin: "http://localhost:5173",
    "Content-Type": "application/json",
  };
}

function sessionCookie(response: request.Response): string {
  const header: unknown = response.headers["set-cookie"];
  const cookies = Array.isArray(header)
    ? header.filter((value): value is string => typeof value === "string")
    : typeof header === "string"
      ? [header]
      : [];
  const cookie = cookies.find((value) => value.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!cookie) throw new Error("Expected a session cookie");
  return cookie.split(";")[0] ?? cookie;
}

async function createAccount(targetApp: ReturnType<typeof createApp> = app): Promise<string> {
  accountNumber += 1;
  const email = `${RUN_ID}-${accountNumber}@example.test`;
  await request(targetApp)
    .post("/api/v1/auth/register")
    .set(mutationHeaders())
    .send({ email, password: PASSWORD, displayName: "Rate Limit Tester" })
    .expect(201);
  const login = await request(targetApp)
    .post("/api/v1/auth/login")
    .set(mutationHeaders())
    .send({ email, password: PASSWORD })
    .expect(200);
  return sessionCookie(login);
}

function expectRateLimited(response: request.Response): void {
  expect(response.status).toBe(429);
  expect(response.body.error).toEqual({
    code: "TOO_MANY_REQUESTS",
    message: "Too many requests. Try again later.",
  });
  expect(response.body.retryAfterSeconds).toBeGreaterThan(0);
  expect(response.body.retryAfterSeconds).toBeLessThanOrEqual(60);
  expect(response.headers["retry-after"]).toBe(String(response.body.retryAfterSeconds));
}

beforeAll(() => {
  env.CHALLENGE_CONTEST_ID = "1920";
  env.CHALLENGE_INDEX = "A";
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: `${RUN_ID}-` } } });
  await prisma.$disconnect();
});

describe("Codeforces handle endpoint rate limits", () => {
  it("allows challenge requests under the limit and rejects threshold + 1 per user", async () => {
    const cookie = await createAccount();

    for (const handle of ["first_handle", "second_handle"]) {
      await request(app)
        .post("/api/v1/users/me/codeforces/challenge")
        .set(mutationHeaders())
        .set("Cookie", cookie)
        .send({ handle })
        .expect(201);
    }

    const limited = await request(app)
      .post("/api/v1/users/me/codeforces/challenge")
      .set(mutationHeaders())
      .set("Cookie", cookie)
      .send({ handle: "third_handle" });
    expectRateLimited(limited);

    const anotherUser = await request(app)
      .post("/api/v1/users/me/codeforces/challenge")
      .set(mutationHeaders())
      .set("Cookie", await createAccount())
      .send({ handle: "another_user" });
    expect(anotherUser.status).toBe(201);
  });

  it("allows verify attempts under the limit and rejects threshold + 1", async () => {
    const cookie = await createAccount();

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await request(app)
        .post("/api/v1/users/me/codeforces/verify")
        .set(mutationHeaders())
        .set("Cookie", cookie);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VERIFICATION_FAILED");
    }

    const limited = await request(app)
      .post("/api/v1/users/me/codeforces/verify")
      .set(mutationHeaders())
      .set("Cookie", cookie);
    expectRateLimited(limited);
  });

  it("limits challenge requests from different users sharing one IP", async () => {
    const ipApp = createApp({
      userRateLimits: { challengeIpMax: 2, challengeIpWindowSeconds: 60 },
    });
    const cookies = [
      await createAccount(ipApp),
      await createAccount(ipApp),
      await createAccount(ipApp),
    ];

    const responses = [];
    for (const [index, cookie] of cookies.entries()) {
      responses.push(
        await request(ipApp)
          .post("/api/v1/users/me/codeforces/challenge")
          .set(mutationHeaders())
          .set("Cookie", cookie)
          .send({ handle: `shared_ip_${index}` }),
      );
    }

    expect(responses[0]?.status).toBe(201);
    expect(responses[1]?.status).toBe(201);
    expect(responses[2]).toBeDefined();
    expectRateLimited(responses[2]);
  });

  it("limits verify attempts from different users sharing one IP", async () => {
    const ipApp = createApp({
      userRateLimits: { verifyIpMax: 2, verifyIpWindowSeconds: 60 },
    });
    const cookies = [
      await createAccount(ipApp),
      await createAccount(ipApp),
      await createAccount(ipApp),
    ];

    const responses = [];
    for (const cookie of cookies) {
      responses.push(
        await request(ipApp)
          .post("/api/v1/users/me/codeforces/verify")
          .set(mutationHeaders())
          .set("Cookie", cookie),
      );
    }

    expect(responses[0]?.status).toBe(400);
    expect(responses[1]?.status).toBe(400);
    expect(responses[2]).toBeDefined();
    expectRateLimited(responses[2]);
  });

  it("applies the IP limit when one user remains below their own limits", async () => {
    const ipApp = createApp({
      userRateLimits: {
        challengeMax: 10,
        challengeIpMax: 2,
        challengeIpWindowSeconds: 60,
        verifyMax: 10,
        verifyIpMax: 2,
        verifyIpWindowSeconds: 60,
      },
    });
    const cookie = await createAccount(ipApp);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      await request(ipApp)
        .post("/api/v1/users/me/codeforces/verify")
        .set(mutationHeaders())
        .set("Cookie", cookie)
        .expect(400);
    }
    const verifyLimited = await request(ipApp)
      .post("/api/v1/users/me/codeforces/verify")
      .set(mutationHeaders())
      .set("Cookie", cookie);
    expectRateLimited(verifyLimited);

    for (const handle of ["under_user_limit_1", "under_user_limit_2"]) {
      await request(ipApp)
        .post("/api/v1/users/me/codeforces/challenge")
        .set(mutationHeaders())
        .set("Cookie", cookie)
        .send({ handle })
        .expect(201);
    }
    const challengeLimited = await request(ipApp)
      .post("/api/v1/users/me/codeforces/challenge")
      .set(mutationHeaders())
      .set("Cookie", cookie)
      .send({ handle: "over_ip_limit" });
    expectRateLimited(challengeLimited);
  });
});
