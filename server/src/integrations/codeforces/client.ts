import { z } from "zod";
import { env } from "../../config/env.js";
import { cfEnvelopeSchema } from "./schemas.js";
import { CFBadResponse, CFRateLimited, CFUnavailable } from "./errors.js";

const MIN_REQUEST_INTERVAL_MS = 2000;
const DEFAULT_TIMEOUT_MS = 15000;
const DEFAULT_MAX_RETRIES = 2;
const USER_AGENT = "Trio/0.1 (BATU ICPC Judge hackathon)";

export interface RequestQueueOptions {
  minIntervalMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

/**
 * One server-wide queue pacing Codeforces calls to at most 1 request per 2
 * seconds (CODEFORCES_API_GUIDE.md section 9, SECURITY.md SEC-5.6).
 * Slots are reserved synchronously, so concurrent callers never share one.
 */
export class RequestQueue {
  private readonly minIntervalMs: number;
  private readonly now: () => number;
  private readonly sleep: (ms: number) => Promise<void>;
  private nextSlotMs = 0;

  constructor(options: RequestQueueOptions = {}) {
    this.minIntervalMs = options.minIntervalMs ?? MIN_REQUEST_INTERVAL_MS;
    this.now = options.now ?? Date.now;
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  }

  async acquire(): Promise<void> {
    const nowMs = this.now();
    const slotMs = Math.max(nowMs, this.nextSlotMs);
    this.nextSlotMs = slotMs + this.minIntervalMs;
    const waitMs = slotMs - nowMs;

    if (waitMs > 0) {
      await this.sleep(waitMs);
    }
  }
}

export const codeforcesQueue = new RequestQueue();

export interface CodeforcesClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxRetries?: number;
  queue?: RequestQueue;
  sleep?: (ms: number) => Promise<void>;
  userAgent?: string;
}

type QueryParams = Record<string, string | number>;

export class CodeforcesClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly queue: RequestQueue;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly userAgent: string;

  constructor(options: CodeforcesClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? env.CF_API_BASE_URL).replace(/\/+$/, "");
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.queue = options.queue ?? codeforcesQueue;
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.userAgent = options.userAgent ?? USER_AGENT;
  }

  async get<T>(
    method: string,
    schema: z.ZodType<T>,
    params: QueryParams = {},
  ): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
      await this.queue.acquire();

      try {
        return await this.request(method, params, schema);
      } catch (error) {
        if (error instanceof CFRateLimited && attempt < this.maxRetries) {
          await this.sleep(Math.min(MIN_REQUEST_INTERVAL_MS * 2 ** attempt, 8000));
          continue;
        }

        throw error;
      }
    }
  }

  private async request<T>(
    method: string,
    params: QueryParams,
    schema: z.ZodType<T>,
  ): Promise<T> {
    const url = new URL(`${this.baseUrl}/${method}`);
    url.searchParams.set("lang", "en");

    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, String(value));
    }

    let response: Response;

    try {
      response = await this.fetchImpl(url.toString(), {
        headers: { Accept: "application/json", "User-Agent": this.userAgent },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw new CFUnavailable("Codeforces is unreachable");
    }

    if (!response.ok) {
      throw new CFUnavailable(`Codeforces responded with HTTP ${response.status}`);
    }

    let payload: unknown;

    try {
      payload = await response.json();
    } catch {
      throw new CFBadResponse("Codeforces returned a non-JSON response");
    }

    const envelope = cfEnvelopeSchema.safeParse(payload);

    if (!envelope.success) {
      throw new CFBadResponse("Codeforces returned an unexpected envelope");
    }

    if (envelope.data.status === "FAILED") {
      const comment = envelope.data.comment;

      if (comment && /limit exceeded/i.test(comment)) {
        throw new CFRateLimited(comment);
      }

      throw new CFBadResponse(comment ?? "Codeforces API call failed");
    }

    const result = schema.safeParse(envelope.data.result);

    if (!result.success) {
      throw new CFBadResponse("Codeforces returned an unexpected result shape");
    }

    return result.data;
  }
}

export const codeforces = new CodeforcesClient();
