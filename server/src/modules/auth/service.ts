import { createHash, randomBytes } from "node:crypto";
import argon2 from "argon2";
import { prisma } from "../../database/index.js";
import { Prisma, type User } from "../../generated/prisma/client.js";
import { AppError, UnauthorizedError } from "../../common/errors/index.js";
import { SESSION_ABSOLUTE_TTL_MS, SESSION_IDLE_TTL_MS } from "../../common/utils/sessionCookie.js";
import type { ChangePasswordInput, LoginInput, RegisterInput } from "./schemas.js";

const PASSWORD_HASH_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

const DUMMY_PASSWORD_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$wHljLs4vUlH1iEfPealP/w$R3T1h9I74qkFFEZB1m+SjOC+9qEsYvFFrrhldJT5cLc";

const GENERIC_LOGIN_ERROR = "Invalid email or password.";

export interface UserDto {
  id: string;
  email: string;
  displayName: string;
  lookingForTeam: boolean;
  cfHandle: string | null;
  cfVerified: boolean;
  cfRating: number | null;
  cfMaxRating: number | null;
  cfRank: string | null;
  mustChangePassword: boolean;
  lastSyncedAt: string | null;
  createdAt: string;
}

export interface LoginResult {
  token: string;
  user: UserDto;
}

export interface AuthenticatedSession {
  userId: string;
  sessionId: string;
  user: UserDto;
}

export function toUserDto(user: User): UserDto {
  const cfVerified = user.cfVerifiedAt !== null;

  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    lookingForTeam: user.lookingForTeam,
    cfHandle: cfVerified ? user.cfHandle : null,
    cfVerified,
    cfRating: user.cfRating,
    cfMaxRating: user.cfMaxRating,
    cfRank: user.cfRank,
    mustChangePassword: user.mustChangePassword,
    lastSyncedAt: user.lastSyncedAt ? user.lastSyncedAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
  };
}

async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, PASSWORD_HASH_OPTIONS);
}

async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function registerUser(input: RegisterInput): Promise<void> {
  const passwordHash = await hashPassword(input.password);
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    return;
  }

  try {
    await prisma.user.create({
      data: {
        email: input.email,
        passwordHash,
        displayName: input.displayName,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return;
    }
    throw error;
  }
}

export async function loginUser(
  input: LoginInput,
  existingSessionToken?: string,
  now = new Date(),
): Promise<LoginResult> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const passwordMatches = await verifyPassword(
    user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    input.password,
  );

  if (!user || !passwordMatches) {
    throw new UnauthorizedError(GENERIC_LOGIN_ERROR);
  }

  // SEC-2.3: a temporary credential is short-lived; an expired one is refused generically.
  if (
    user.mustChangePassword &&
    user.tempPasswordExpiresAt !== null &&
    user.tempPasswordExpiresAt.getTime() <= now.getTime()
  ) {
    throw new UnauthorizedError(GENERIC_LOGIN_ERROR);
  }

  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const existingTokenHash = existingSessionToken ? hashSessionToken(existingSessionToken) : null;

  await prisma.$transaction(async (tx) => {
    if (existingTokenHash) {
      await tx.session.deleteMany({ where: { tokenHash: existingTokenHash } });
    }

    await tx.session.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: new Date(now.getTime() + SESSION_IDLE_TTL_MS),
        createdAt: now,
      },
    });
  });

  return { token, user: toUserDto(user) };
}

export async function authenticateSession(
  token: string,
  now = new Date(),
): Promise<AuthenticatedSession> {
  const tokenHash = hashSessionToken(token);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!session) {
    throw new UnauthorizedError();
  }

  const nowMs = now.getTime();
  const absoluteExpiryMs = session.createdAt.getTime() + SESSION_ABSOLUTE_TTL_MS;

  if (nowMs >= absoluteExpiryMs || nowMs >= session.expiresAt.getTime()) {
    await prisma.session.deleteMany({ where: { id: session.id } });
    throw new UnauthorizedError();
  }

  const nextExpiresAt = new Date(Math.min(nowMs + SESSION_IDLE_TTL_MS, absoluteExpiryMs));
  const updated = await prisma.session.updateMany({
    where: { id: session.id },
    data: { expiresAt: nextExpiresAt },
  });

  if (updated.count === 0) {
    throw new UnauthorizedError();
  }

  return {
    userId: session.userId,
    sessionId: session.id,
    user: toUserDto(session.user),
  };
}

export async function logoutSession(sessionId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { id: sessionId } });
}

export async function changeUserPassword(
  userId: string,
  input: ChangePasswordInput,
  now = new Date(),
): Promise<LoginResult> {
  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) {
    throw new UnauthorizedError();
  }

  const passwordMatches = await verifyPassword(user.passwordHash, input.currentPassword);

  if (!passwordMatches) {
    throw new AppError(400, "CURRENT_PASSWORD_INCORRECT", "Current password is incorrect.");
  }

  const passwordHash = await hashPassword(input.newPassword);
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);

  const updatedUser = await prisma.$transaction(async (tx) => {
    await tx.session.deleteMany({ where: { userId } });
    await tx.session.create({
      data: {
        userId,
        tokenHash,
        expiresAt: new Date(now.getTime() + SESSION_IDLE_TTL_MS),
        createdAt: now,
      },
    });

    return tx.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        mustChangePassword: false,
        tempPasswordExpiresAt: null,
      },
    });
  });

  return { token, user: toUserDto(updatedUser) };
}
