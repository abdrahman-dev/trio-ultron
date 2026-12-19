import { createHash, randomUUID } from "node:crypto";
import argon2 from "argon2";
import request from "supertest";
import { afterAll, describe, expect, it, vi } from "vitest";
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
const NEW_PASSWORD = "new correct horse battery staple";
let emailCounter = 0;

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

function setCookies(res: request.Response): string[] {
  const header: unknown = res.headers["set-cookie"];

  if (Array.isArray(header)) {
    return header.filter((value): value is string => typeof value === "string");
  }

  return typeof header === "string" ? [header] : [];
}

function sessionCookie(res: request.Response): string {
  const cookie = setCookies(res).find((value) =>
    value.startsWith(`${SESSION_COOKIE_NAME}=`),
  );

  if (!cookie) {
    throw new Error("Expected a session cookie");
  }

  return cookie.split(";")[0] ?? cookie;
}

function sessionToken(res: request.Response): string {
  const cookie = sessionCookie(res);
  return decodeURIComponent(cookie.slice(SESSION_COOKIE_NAME.length + 1));
}

async function registerTestUser(
  email: string,
  options: { password?: string; displayName?: string } = {},
): Promise<request.Response> {
  return request(app)
    .post("/api/v1/auth/register")
    .set(mutationHeaders())
    .send({
      email,
      password: options.password ?? PASSWORD,
      displayName: options.displayName ?? "Test Student",
    });
}

async function loginTestUser(
  email: string,
  password = PASSWORD,
  cookie?: string,
): Promise<request.Response> {
  const req = request(app)
    .post("/api/v1/auth/login")
    .set(mutationHeaders())
    .send({ email, password });

  if (cookie) {
    req.set("Cookie", cookie);
  }

  return req;
}

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: `${RUN_ID}-` } } });
  await prisma.$disconnect();
});

describe("POST /api/v1/auth/register", () => {
  it("rejects short and common passwords without creating users", async () => {
    const shortEmail = testEmail("short-password");
    const short = await registerTestUser(shortEmail, { password: "abcdefg" });
    expect(short.status).toBe(400);

    const commonEmail = testEmail("common-password");
    const common = await registerTestUser(commonEmail, { password: "Password123456" });
    expect(common.status).toBe(400);

    const users = await prisma.user.findMany({
      where: { email: { in: [shortEmail, commonEmail] } },
    });
    expect(users).toHaveLength(0);
  });

  it("stores Argon2id PHC hashes with unique salts and never returns the hash", async () => {
    const firstEmail = testEmail("hash-first");
    const secondEmail = testEmail("hash-second");

    const first = await registerTestUser(firstEmail);
    const second = await registerTestUser(secondEmail);
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(JSON.stringify(first.body)).not.toContain("$argon2");
    expect(setCookies(first)).toHaveLength(0);

    const users = await prisma.user.findMany({
      where: { email: { in: [firstEmail, secondEmail] } },
    });
    expect(users).toHaveLength(2);

    const [firstUser, secondUser] = users;
    expect(firstUser?.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(secondUser?.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(firstUser?.passwordHash).not.toBe(secondUser?.passwordHash);
    expect(await argon2.verify(firstUser?.passwordHash ?? "", PASSWORD)).toBe(true);
    expect(await argon2.verify(secondUser?.passwordHash ?? "", PASSWORD)).toBe(true);
  });

  it("normalizes email and rejects overlong display names", async () => {
    const email = testEmail("normalized");
    const response = await registerTestUser(`  ${email.toUpperCase()}  `, {
      displayName: "  Student Name  ",
    });
    expect(response.status).toBe(201);

    const user = await prisma.user.findUnique({ where: { email } });
    expect(user?.email).toBe(email);
    expect(user?.displayName).toBe("Student Name");

    const longNameEmail = testEmail("long-name");
    const longName = await registerTestUser(longNameEmail, {
      displayName: "x".repeat(81),
    });
    expect(longName.status).toBe(400);
    expect(await prisma.user.findUnique({ where: { email: longNameEmail } })).toBeNull();
  });

  it("returns the same response for duplicate registration and overwrites nothing", async () => {
    const email = testEmail("duplicate");
    const first = await registerTestUser(email, { displayName: "Original Name" });
    expect(first.status).toBe(201);

    const original = await prisma.user.findUnique({ where: { email } });
    expect(original).not.toBeNull();
    const originalSessions = await prisma.session.count({
      where: { userId: original?.id },
    });
    expect(originalSessions).toBe(0);

    const second = await registerTestUser(` ${email.toUpperCase()} `, {
      password: "a completely different long password",
      displayName: "Second Attempt",
    });
    expect(second.status).toBe(first.status);
    expect(second.body).toEqual(first.body);
    expect(setCookies(second)).toHaveLength(0);

    const stored = await prisma.user.findUnique({ where: { email } });
    expect(stored?.passwordHash).toBe(original?.passwordHash);
    expect(stored?.displayName).toBe("Original Name");
    expect(
      await prisma.session.count({ where: { userId: original?.id } }),
    ).toBe(0);

    const login = await loginTestUser(email);
    expect(login.status).toBe(200);
  });

  it("rejects unknown registration fields", async () => {
    const email = testEmail("mass-assignment");
    const response = await request(app)
      .post("/api/v1/auth/register")
      .set(mutationHeaders())
      .send({
        email,
        password: PASSWORD,
        displayName: "Test Student",
        systemRole: "ADMIN",
      });

    expect(response.status).toBe(400);
    expect(await prisma.user.findUnique({ where: { email } })).toBeNull();
  });
});

describe("POST /api/v1/auth/login", () => {
  it("returns the same generic error for unknown email and wrong password", async () => {
    const email = testEmail("generic-login");
    await registerTestUser(email);

    const wrongPassword = await loginTestUser(email, "not the right password");
    const unknownEmail = await loginTestUser(testEmail("missing"), PASSWORD);

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
    expect(wrongPassword.body).toEqual({
      error: { code: "UNAUTHORIZED", message: "Invalid email or password." },
    });
  });

  it("sets the required session cookie and stores only the token hash", async () => {
    const email = testEmail("session-cookie");
    await registerTestUser(email);
    const response = await loginTestUser(email);
    expect(response.status).toBe(200);

    const rawCookie = setCookies(response).find((value) =>
      value.startsWith(`${SESSION_COOKIE_NAME}=`),
    );
    expect(rawCookie).toBeDefined();
    expect(rawCookie).toContain("HttpOnly");
    expect(rawCookie).toContain("Secure");
    expect(rawCookie).toContain("SameSite=Strict");
    expect(rawCookie).toContain("Path=/");
    expect(rawCookie).not.toMatch(/(?:^|;\s*)Domain=/i);

    const token = sessionToken(response);
    expect(token.length).toBeGreaterThanOrEqual(43);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    const sessions = await prisma.session.findMany({ where: { userId: user.id } });
    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.tokenHash).toBe(
      createHash("sha256").update(token).digest("hex"),
    );
    expect(sessions[0]?.tokenHash).not.toContain(token);
    expect(response.body.data).toMatchObject({
      id: user.id,
      email,
      cfVerified: false,
      mustChangePassword: false,
    });
    expect(response.body.data).not.toHaveProperty("passwordHash");
  });

  it("rotates the session and invalidates a pre-login cookie", async () => {
    const email = testEmail("fixation");
    await registerTestUser(email);

    const firstLogin = await loginTestUser(email);
    const oldCookie = sessionCookie(firstLogin);
    const oldToken = sessionToken(firstLogin);

    const secondLogin = await loginTestUser(email, PASSWORD, oldCookie);
    expect(secondLogin.status).toBe(200);
    const newCookie = sessionCookie(secondLogin);
    const newToken = sessionToken(secondLogin);
    expect(newToken).not.toBe(oldToken);

    const oldReplay = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", oldCookie);
    expect(oldReplay.status).toBe(401);

    const newMe = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", newCookie);
    expect(newMe.status).toBe(200);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(1);
  });
});

describe("sessions and authenticated middleware", () => {
  it("rejects /auth/me without a session", async () => {
    const response = await request(app).get("/api/v1/auth/me");
    expect(response.status).toBe(401);
  });

  it("slides the idle expiry on authenticated activity", async () => {
    const email = testEmail("sliding");
    await registerTestUser(email);
    const login = await loginTestUser(email);
    const cookie = sessionCookie(login);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    const session = await prisma.session.findFirstOrThrow({
      where: { userId: user.id },
    });
    const earlierExpiry = new Date(Date.now() + 60 * 60 * 1000);
    await prisma.session.update({
      where: { id: session.id },
      data: { expiresAt: earlierExpiry },
    });

    const me = await request(app).get("/api/v1/auth/me").set("Cookie", cookie);
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe(email);

    const updated = await prisma.session.findUniqueOrThrow({
      where: { id: session.id },
    });
    expect(updated.expiresAt.getTime()).toBeGreaterThan(
      earlierExpiry.getTime() + 60 * 60 * 1000,
    );
  });

  it("rejects and deletes idle-expired and absolute-expired sessions", async () => {
    const email = testEmail("expiry");
    await registerTestUser(email);
    const firstLogin = await loginTestUser(email);
    const firstCookie = sessionCookie(firstLogin);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    const idleSession = await prisma.session.findFirstOrThrow({
      where: { userId: user.id },
    });
    await prisma.session.update({
      where: { id: idleSession.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const idleResponse = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", firstCookie);
    expect(idleResponse.status).toBe(401);
    expect(
      await prisma.session.findUnique({ where: { id: idleSession.id } }),
    ).toBeNull();

    const secondLogin = await loginTestUser(email);
    const secondCookie = sessionCookie(secondLogin);
    const absoluteSession = await prisma.session.findFirstOrThrow({
      where: { userId: user.id },
    });
    await prisma.session.update({
      where: { id: absoluteSession.id },
      data: {
        createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    const absoluteResponse = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", secondCookie);
    expect(absoluteResponse.status).toBe(401);
    expect(
      await prisma.session.findUnique({ where: { id: absoluteSession.id } }),
    ).toBeNull();
  });

  it("invalidates the session immediately on logout and rejects replay", async () => {
    const email = testEmail("logout");
    await registerTestUser(email);
    const login = await loginTestUser(email);
    const cookie = sessionCookie(login);

    const logout = await request(app)
      .post("/api/v1/auth/logout")
      .set(mutationHeaders())
      .set("Cookie", cookie)
      .send({});
    expect(logout.status).toBe(200);
    expect(logout.body).toEqual({ data: { loggedOut: true } });
    expect(
      setCookies(logout).some((value) => value.startsWith(`${SESSION_COOKIE_NAME}=`)),
    ).toBe(true);

    const replay = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", cookie);
    expect(replay.status).toBe(401);

    const unauthenticatedLogout = await request(app)
      .post("/api/v1/auth/logout")
      .set(mutationHeaders())
      .send({});
    expect(unauthenticatedLogout.status).toBe(401);
  });
});

describe("POST /api/v1/auth/change-password", () => {
  it("requires a current session", async () => {
    const email = testEmail("change-unauth");
    const response = await request(app)
      .post("/api/v1/auth/change-password")
      .set(mutationHeaders())
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });

    expect(response.status).toBe(401);
    expect(await prisma.user.findUnique({ where: { email } })).toBeNull();
  });

  it("rejects wrong current passwords, weak new passwords, and extra fields without changing state", async () => {
    const email = testEmail("change-rejected");
    await registerTestUser(email);
    const login = await loginTestUser(email);
    const cookie = sessionCookie(login);
    const before = await prisma.user.findUniqueOrThrow({ where: { email } });
    const beforeSessions = await prisma.session.findMany({
      where: { userId: before.id },
      orderBy: { id: "asc" },
    });

    const wrongCurrent = await request(app)
      .post("/api/v1/auth/change-password")
      .set(mutationHeaders())
      .set("Cookie", cookie)
      .send({ currentPassword: "not the current password", newPassword: NEW_PASSWORD });
    expect(wrongCurrent.status).toBe(400);
    expect(wrongCurrent.body).toEqual({
      error: { code: "CURRENT_PASSWORD_INCORRECT", message: "Current password is incorrect." },
    });

    const shortNew = await request(app)
      .post("/api/v1/auth/change-password")
      .set(mutationHeaders())
      .set("Cookie", cookie)
      .send({ currentPassword: PASSWORD, newPassword: "short" });
    expect(shortNew.status).toBe(400);

    const commonNew = await request(app)
      .post("/api/v1/auth/change-password")
      .set(mutationHeaders())
      .set("Cookie", cookie)
      .send({ currentPassword: PASSWORD, newPassword: "Password123456" });
    expect(commonNew.status).toBe(400);

    const massAssignment = await request(app)
      .post("/api/v1/auth/change-password")
      .set(mutationHeaders())
      .set("Cookie", cookie)
      .send({
        currentPassword: PASSWORD,
        newPassword: NEW_PASSWORD,
        mustChangePassword: false,
        systemRole: "ADMIN",
      });
    expect(massAssignment.status).toBe(400);

    const after = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(after.passwordHash).toBe(before.passwordHash);
    expect(after.mustChangePassword).toBe(before.mustChangePassword);
    const afterSessions = await prisma.session.findMany({
      where: { userId: before.id },
      orderBy: { id: "asc" },
    });
    expect(afterSessions.map((session) => session.tokenHash)).toEqual(
      beforeSessions.map((session) => session.tokenHash),
    );
  });

  it("rotates the session, revokes other sessions, and clears forced-change flags", async () => {
    const email = testEmail("change-success");
    await registerTestUser(email);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    await prisma.user.update({
      where: { id: user.id },
      data: {
        mustChangePassword: true,
        tempPasswordExpiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });

    const firstLogin = await loginTestUser(email);
    const firstCookie = sessionCookie(firstLogin);
    const secondLogin = await loginTestUser(email);
    const secondCookie = sessionCookie(secondLogin);
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(2);

    const change = await request(app)
      .post("/api/v1/auth/change-password")
      .set(mutationHeaders())
      .set("Cookie", firstCookie)
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    expect(change.status).toBe(200);
    expect(change.body.data).toMatchObject({
      id: user.id,
      email,
      mustChangePassword: false,
    });
    expect(change.body.data).not.toHaveProperty("passwordHash");

    const newCookie = sessionCookie(change);
    const newToken = sessionToken(change);
    expect(newToken).not.toBe(sessionToken(firstLogin));
    expect(newToken).not.toBe(sessionToken(secondLogin));

    for (const oldCookie of [firstCookie, secondCookie]) {
      const replay = await request(app).get("/api/v1/auth/me").set("Cookie", oldCookie);
      expect(replay.status).toBe(401);
    }

    const me = await request(app).get("/api/v1/auth/me").set("Cookie", newCookie);
    expect(me.status).toBe(200);
    expect(me.body.data.mustChangePassword).toBe(false);

    const sessions = await prisma.session.findMany({ where: { userId: user.id } });
    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.tokenHash).toBe(
      createHash("sha256").update(newToken).digest("hex"),
    );

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(updated.mustChangePassword).toBe(false);
    expect(updated.tempPasswordExpiresAt).toBeNull();
    expect(await argon2.verify(updated.passwordHash, NEW_PASSWORD)).toBe(true);
    expect(await argon2.verify(updated.passwordHash, PASSWORD)).toBe(false);

    const oldPasswordLogin = await loginTestUser(email, PASSWORD);
    expect(oldPasswordLogin.status).toBe(401);
    const newPasswordLogin = await loginTestUser(email, NEW_PASSWORD);
    expect(newPasswordLogin.status).toBe(200);
  });

  it("refuses an expired temporary credential with the generic login error", async () => {
    const email = testEmail("expired-temp");
    await registerTestUser(email);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    await prisma.user.update({
      where: { id: user.id },
      data: {
        mustChangePassword: true,
        tempPasswordExpiresAt: new Date(Date.now() - 60_000),
      },
    });

    const login = await loginTestUser(email);

    expect(login.status).toBe(401);
    expect(login.body.error.message).toBe("Invalid email or password.");
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(0);
  });

  it("locks a temporary-password account to the password-change routes", async () => {
    const email = testEmail("temp-lock");
    await registerTestUser(email);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    await prisma.user.update({
      where: { id: user.id },
      data: {
        mustChangePassword: true,
        tempPasswordExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    const login = await loginTestUser(email);
    const cookie = sessionCookie(login);

    const blocked = await request(app).get("/api/v1/groups").set("Cookie", cookie);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe("PASSWORD_CHANGE_REQUIRED");

    const me = await request(app).get("/api/v1/auth/me").set("Cookie", cookie);
    expect(me.status).toBe(200);
    expect(me.body.data.mustChangePassword).toBe(true);

    const changed = await request(app)
      .post("/api/v1/auth/change-password")
      .set(mutationHeaders())
      .set("Cookie", cookie)
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    expect(changed.status).toBe(200);
  });
});

describe("authentication rate limiting", () => {
  function expectRateLimited(response: request.Response): void {
    expect(response.status).toBe(429);
    expect(response.body).toEqual({
      error: { code: "TOO_MANY_REQUESTS", message: "Too many requests. Try again later." },
      retryAfterSeconds: expect.any(Number),
    });
    expect(response.body.retryAfterSeconds).toBeGreaterThan(0);
    expect(response.headers["retry-after"]).toBe(String(response.body.retryAfterSeconds));
  }

  it("limits registration requests per IP after the configured threshold", async () => {
    const limitedApp = createApp({ authRateLimits: { registerMax: 2 } });

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await request(limitedApp)
        .post("/api/v1/auth/register")
        .set(mutationHeaders())
        .send({
          email: testEmail(`register-limit-${attempt}`),
          password: PASSWORD,
          displayName: "Test Student",
        });
      expect(response.status).toBe(201);
    }

    const limited = await request(limitedApp)
      .post("/api/v1/auth/register")
      .set(mutationHeaders())
      .send({
        email: testEmail("register-limited"),
        password: PASSWORD,
        displayName: "Test Student",
      });
    expectRateLimited(limited);
  });

  it("increases delays for one email without delaying another email and resets on success", async () => {
    const firstEmail = testEmail("delay-first");
    const secondEmail = testEmail("delay-second");
    await registerTestUser(firstEmail);
    await registerTestUser(secondEmail);

    const delays: number[] = [];
    const limitedApp = createApp({
      authRateLimits: {
        loginMax: 100,
        loginFailureBaseDelayMs: 25,
        loginFailureMaxDelayMs: 50,
        sleep: async (milliseconds) => {
          delays.push(milliseconds);
        },
      },
    });

    for (let attempt = 0; attempt < 4; attempt += 1) {
      const response = await request(limitedApp)
        .post("/api/v1/auth/login")
        .set(mutationHeaders())
        .send({ email: firstEmail, password: "not the right password" });
      expect(response.status).toBe(401);
    }
    expect(delays).toEqual([25, 50, 50]);

    const otherAccount = await request(limitedApp)
      .post("/api/v1/auth/login")
      .set(mutationHeaders())
      .send({ email: secondEmail, password: PASSWORD });
    expect(otherAccount.status).toBe(200);
    expect(delays).toEqual([25, 50, 50]);

    const firstAccountSuccess = await request(limitedApp)
      .post("/api/v1/auth/login")
      .set(mutationHeaders())
      .send({ email: firstEmail, password: PASSWORD });
    expect(firstAccountSuccess.status).toBe(200);
    expect(delays).toEqual([25, 50, 50, 50]);

    const afterReset = await request(limitedApp)
      .post("/api/v1/auth/login")
      .set(mutationHeaders())
      .send({ email: firstEmail, password: "not the right password" });
    expect(afterReset.status).toBe(401);
    expect(delays).toEqual([25, 50, 50, 50]);
  });

  it("allows the correct password after the login IP window clears without locking the account", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });

    try {
      const email = testEmail("login-window-reset");
      await registerTestUser(email);
      const limitedApp = createApp({
        authRateLimits: {
          loginMax: 3,
          loginFailureBaseDelayMs: 1,
          sleep: () => Promise.resolve(),
        },
      });

      for (let attempt = 0; attempt < 3; attempt += 1) {
        const response = await request(limitedApp)
          .post("/api/v1/auth/login")
          .set(mutationHeaders())
          .send({ email, password: "not the right password" });
        expect(response.status).toBe(401);
        expect(response.body.error.message).toBe("Invalid email or password.");
      }

      const limited = await request(limitedApp)
        .post("/api/v1/auth/login")
        .set(mutationHeaders())
        .send({ email, password: PASSWORD });
      expectRateLimited(limited);

      vi.setSystemTime(Date.now() + 901_000);
      const recovered = await request(limitedApp)
        .post("/api/v1/auth/login")
        .set(mutationHeaders())
        .send({ email, password: PASSWORD });
      expect(recovered.status).toBe(200);
      expect(recovered.body.data.email).toBe(email);
    } finally {
      vi.useRealTimers();
    }
  });

  it("limits change-password requests per IP and accepts the correct password after the window", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });

    try {
      const email = testEmail("change-limit");
      await registerTestUser(email);
      const login = await loginTestUser(email);
      const cookie = sessionCookie(login);
      const limitedApp = createApp({ authRateLimits: { changePasswordMax: 2 } });

      for (let attempt = 0; attempt < 2; attempt += 1) {
        const response = await request(limitedApp)
          .post("/api/v1/auth/change-password")
          .set(mutationHeaders())
          .set("Cookie", cookie)
          .send({ currentPassword: "not the current password", newPassword: NEW_PASSWORD });
        expect(response.status).toBe(400);
        expect(response.body.error.code).toBe("CURRENT_PASSWORD_INCORRECT");
      }

      const limited = await request(limitedApp)
        .post("/api/v1/auth/change-password")
        .set(mutationHeaders())
        .set("Cookie", cookie)
        .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
      expectRateLimited(limited);

      vi.setSystemTime(Date.now() + 901_000);
      const recovered = await request(limitedApp)
        .post("/api/v1/auth/change-password")
        .set(mutationHeaders())
        .set("Cookie", cookie)
        .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
      expect(recovered.status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("CSRF and CORS middleware", () => {
  it("rejects missing custom header and foreign Origin before logout or protected handlers", async () => {
    const email = testEmail("csrf");
    await registerTestUser(email);
    const login = await loginTestUser(email);
    const cookie = sessionCookie(login);

    const missingHeader = await request(app)
      .post("/api/v1/auth/logout")
      .set("Origin", ORIGIN)
      .set("Content-Type", "application/json")
      .set("Cookie", cookie)
      .send({});
    expect(missingHeader.status).toBe(403);

    const stillValid = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", cookie);
    expect(stillValid.status).toBe(200);

    const foreignOrigin = await request(app)
      .post("/api/v1/auth/logout")
      .set("X-Requested-With", "XMLHttpRequest")
      .set("Origin", "https://evil.example")
      .set("Content-Type", "application/json")
      .set("Cookie", cookie)
      .send({});
    expect(foreignOrigin.status).toBe(403);

    const getWithForeignOrigin = await request(app)
      .get("/api/v1/auth/me")
      .set("Origin", "https://evil.example")
      .set("Cookie", cookie);
    expect(getWithForeignOrigin.status).toBe(200);

    const wrongContentType = await request(app)
      .post("/api/v1/auth/logout")
      .set("X-Requested-With", "XMLHttpRequest")
      .set("Origin", ORIGIN)
      .set("Content-Type", "text/plain")
      .set("Cookie", cookie)
      .send("{}");
    expect(wrongContentType.status).toBe(415);

    const logout = await request(app)
      .post("/api/v1/auth/logout")
      .set(mutationHeaders())
      .set("Cookie", cookie)
      .send({});
    expect(logout.status).toBe(200);
  });

  it("applies CSRF checks to login and registration too", async () => {
    const email = testEmail("preauth-csrf");
    await registerTestUser(email);

    const loginWithoutHeader = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", ORIGIN)
      .set("Content-Type", "application/json")
      .send({ email, password: PASSWORD });
    expect(loginWithoutHeader.status).toBe(403);

    const loginWithForeignOrigin = await request(app)
      .post("/api/v1/auth/login")
      .set("X-Requested-With", "XMLHttpRequest")
      .set("Origin", "https://evil.example")
      .set("Content-Type", "application/json")
      .send({ email, password: PASSWORD });
    expect(loginWithForeignOrigin.status).toBe(403);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(0);

    const rejectedEmail = testEmail("preauth-register");
    const registerWithForeignOrigin = await request(app)
      .post("/api/v1/auth/register")
      .set("X-Requested-With", "XMLHttpRequest")
      .set("Origin", "https://evil.example")
      .set("Content-Type", "application/json")
      .send({ email: rejectedEmail, password: PASSWORD, displayName: "Test" });
    expect(registerWithForeignOrigin.status).toBe(403);
    expect(await prisma.user.findUnique({ where: { email: rejectedEmail } })).toBeNull();
  });

  it("allows CORS only for the configured origin with credentials and Vary: Origin", async () => {
    const allowed = await request(app)
      .options("/api/v1/auth/login")
      .set("Origin", ORIGIN)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type,x-requested-with");
    expect(allowed.status).toBe(204);
    expect(allowed.headers["access-control-allow-origin"]).toBe(ORIGIN);
    expect(allowed.headers["access-control-allow-credentials"]).toBe("true");
    expect(allowed.headers.vary).toContain("Origin");

    const foreign = await request(app)
      .options("/api/v1/auth/login")
      .set("Origin", "https://evil.example")
      .set("Access-Control-Request-Method", "POST");
    expect(foreign.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
