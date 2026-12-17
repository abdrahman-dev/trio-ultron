import type { Request, RequestHandler } from "express";
import { RateLimiterMemory } from "rate-limiter-flexible";
import { env } from "../../config/env.js";
import { TooManyRequestsError } from "../../common/errors/index.js";
import { asyncHandler } from "../../common/middleware/asyncHandler.js";
import { getAuth } from "../../common/middleware/authenticate.js";

const RATE_LIMIT_MESSAGE = "Too many requests. Try again later.";

export interface UserRateLimitOptions {
  challengeMax?: number;
  challengeWindowSeconds?: number;
  challengeIpMax?: number;
  challengeIpWindowSeconds?: number;
  verifyMax?: number;
  verifyWindowSeconds?: number;
  verifyIpMax?: number;
  verifyIpWindowSeconds?: number;
}

function requestIp(req: Request): string {
  return req.ip ?? req.socket.remoteAddress ?? "unknown";
}

function isRateLimitRejection(error: unknown): error is { msBeforeNext: number } {
  return (
    typeof error === "object" &&
    error !== null &&
    "msBeforeNext" in error &&
    typeof error.msBeforeNext === "number"
  );
}

function createLimiter(points: number, duration: number): RateLimiterMemory {
  return new RateLimiterMemory({ points, duration });
}

function createIpLimiter(keyPrefix: string, points: number, duration: number): RequestHandler {
  const limiter = new RateLimiterMemory({ keyPrefix, points, duration });

  return asyncHandler(async (req, _res, next) => {
    try {
      await limiter.consume(requestIp(req));
    } catch (error) {
      if (!isRateLimitRejection(error)) throw error;
      const retryAfterSeconds = Math.max(1, Math.ceil(error.msBeforeNext / 1000));
      throw new TooManyRequestsError(RATE_LIMIT_MESSAGE, retryAfterSeconds);
    }

    next();
  });
}

function perUser(
  limiter: RateLimiterMemory,
  keyPrefix: "challenge" | "verify",
): RequestHandler {
  return asyncHandler(async (req: Request, _res, next) => {
    try {
      await limiter.consume(`${keyPrefix}:${getAuth(req).userId}`);
      next();
    } catch (error) {
      if (!isRateLimitRejection(error)) throw error;
      const retryAfterSeconds = Math.max(1, Math.ceil(error.msBeforeNext / 1000));
      throw new TooManyRequestsError(RATE_LIMIT_MESSAGE, retryAfterSeconds);
    }
  });
}

export function createUserRateLimiters(options: UserRateLimitOptions = {}) {
  return {
    challenge: {
      ip: createIpLimiter(
        "cf-challenge-ip",
        options.challengeIpMax ?? env.AUTH_CF_CHALLENGE_IP_RATE_LIMIT_MAX,
        options.challengeIpWindowSeconds ?? env.AUTH_CF_CHALLENGE_IP_RATE_LIMIT_WINDOW_SECONDS,
      ),
      user: perUser(
        createLimiter(
          options.challengeMax ?? env.AUTH_CF_CHALLENGE_RATE_LIMIT_MAX,
          options.challengeWindowSeconds ?? env.AUTH_CF_CHALLENGE_RATE_LIMIT_WINDOW_SECONDS,
        ),
        "challenge",
      ),
    },
    verify: {
      ip: createIpLimiter(
        "cf-verify-ip",
        options.verifyIpMax ?? env.AUTH_CF_VERIFY_IP_RATE_LIMIT_MAX,
        options.verifyIpWindowSeconds ?? env.AUTH_CF_VERIFY_IP_RATE_LIMIT_WINDOW_SECONDS,
      ),
      user: perUser(
        createLimiter(
          options.verifyMax ?? env.AUTH_CF_VERIFY_RATE_LIMIT_MAX,
          options.verifyWindowSeconds ?? env.AUTH_CF_VERIFY_RATE_LIMIT_WINDOW_SECONDS,
        ),
        "verify",
      ),
    },
  };
}
