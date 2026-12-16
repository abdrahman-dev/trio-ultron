import type { Request, RequestHandler } from "express";
import { RateLimiterMemory } from "rate-limiter-flexible";
import { env } from "../../config/env.js";
import { TooManyRequestsError } from "../../common/errors/index.js";
import { asyncHandler } from "../../common/middleware/asyncHandler.js";
import type { LoginInput } from "./schemas.js";

export const LOGIN_FAILURE_BASE_DELAY_MS = 1_000;
export const LOGIN_FAILURE_MAX_DELAY_MS = 30_000;

const RATE_LIMIT_MESSAGE = "Too many requests. Try again later.";

type Sleep = (milliseconds: number) => Promise<void>;

export interface AuthRateLimitOptions {
  loginMax?: number;
  registerMax?: number;
  changePasswordMax?: number;
  loginFailureBaseDelayMs?: number;
  loginFailureMaxDelayMs?: number;
  sleep?: Sleep;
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

function createIpLimiter(keyPrefix: string, points: number, duration: number): RequestHandler {
  const limiter = new RateLimiterMemory({ keyPrefix, points, duration });

  return asyncHandler(async (req, _res, next) => {
    try {
      await limiter.consume(requestIp(req));
    } catch (error) {
      if (!isRateLimitRejection(error)) {
        throw error;
      }

      const retryAfterSeconds = Math.max(1, Math.ceil(error.msBeforeNext / 1000));
      throw new TooManyRequestsError(RATE_LIMIT_MESSAGE, retryAfterSeconds);
    }

    next();
  });
}

export class LoginFailureThrottle {
  private readonly limiter: RateLimiterMemory;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly sleep: Sleep;

  constructor(options: AuthRateLimitOptions = {}) {
    this.limiter = new RateLimiterMemory({
      keyPrefix: "auth-login-failures",
      points: Number.MAX_SAFE_INTEGER,
      duration: env.AUTH_LOGIN_RATE_LIMIT_WINDOW_SECONDS,
    });
    this.baseDelayMs = options.loginFailureBaseDelayMs ?? LOGIN_FAILURE_BASE_DELAY_MS;
    this.maxDelayMs = options.loginFailureMaxDelayMs ?? LOGIN_FAILURE_MAX_DELAY_MS;
    this.sleep =
      options.sleep ??
      ((milliseconds) => new Promise<void>((resolve) => setTimeout(resolve, milliseconds)));
  }

  private key(req: Request): string {
    const { email } = req.body as LoginInput;
    return JSON.stringify([email, requestIp(req)]);
  }

  readonly wait: RequestHandler = asyncHandler(async (req, _res, next) => {
    const state = await this.limiter.get(this.key(req));
    const failures = state?.consumedPoints ?? 0;

    if (failures > 0) {
      const exponent = Math.min(failures - 1, 30);
      const delayMs = Math.min(this.maxDelayMs, this.baseDelayMs * 2 ** exponent);
      await this.sleep(delayMs);
    }

    next();
  });

  async recordFailure(req: Request): Promise<void> {
    await this.limiter.penalty(this.key(req));
  }

  async reset(req: Request): Promise<void> {
    await this.limiter.delete(this.key(req));
  }
}

export function createAuthRateLimiters(options: AuthRateLimitOptions = {}) {
  return {
    register: createIpLimiter(
      "auth-register-ip",
      options.registerMax ?? env.AUTH_REGISTER_RATE_LIMIT_MAX,
      env.AUTH_REGISTER_RATE_LIMIT_WINDOW_SECONDS,
    ),
    login: createIpLimiter(
      "auth-login-ip",
      options.loginMax ?? env.AUTH_LOGIN_RATE_LIMIT_MAX,
      env.AUTH_LOGIN_RATE_LIMIT_WINDOW_SECONDS,
    ),
    changePassword: createIpLimiter(
      "auth-change-password-ip",
      options.changePasswordMax ?? env.AUTH_CHANGE_PASSWORD_RATE_LIMIT_MAX,
      env.AUTH_CHANGE_PASSWORD_RATE_LIMIT_WINDOW_SECONDS,
    ),
    loginFailures: new LoginFailureThrottle(options),
  };
}
