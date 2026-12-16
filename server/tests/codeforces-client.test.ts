import { describe, expect, it, vi } from "vitest";
import {
  CodeforcesClient,
  RequestQueue,
  type CodeforcesClientOptions,
} from "../src/integrations/codeforces/client.js";
import {
  CFBadResponse,
  CFRateLimited,
  CFUnavailable,
} from "../src/integrations/codeforces/errors.js";
import { cfUserInfoResultSchema } from "../src/integrations/codeforces/schemas.js";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function createTestClient(
  fetchImpl: typeof fetch,
  options: Partial<CodeforcesClientOptions> = {},
): { client: CodeforcesClient; sleeps: number[] } {
  const sleeps: number[] = [];
  const client = new CodeforcesClient({
    baseUrl: "https://codeforces.test/api",
    fetchImpl,
    queue: new RequestQueue({ minIntervalMs: 0 }),
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    ...options,
  });

  return { client, sleeps };
}

describe("Codeforces pacing queue", () => {
  it("spaces request starts by the minimum interval", async () => {
    const waits: number[] = [];
    let nowMs = 1_000;
    const queue = new RequestQueue({
      minIntervalMs: 2000,
      now: () => nowMs,
      sleep: async (ms) => {
        waits.push(ms);
        nowMs += ms;
      },
    });

    await queue.acquire();
    await queue.acquire();
    await queue.acquire();

    expect(waits).toEqual([2000, 2000]);
  });

  it("reserves distinct slots for concurrent callers", async () => {
    const waits: number[] = [];
    let nowMs = 0;
    const queue = new RequestQueue({
      minIntervalMs: 2000,
      now: () => nowMs,
      sleep: async (ms) => {
        waits.push(ms);
        nowMs += ms;
      },
    });

    await Promise.all([queue.acquire(), queue.acquire(), queue.acquire()]);

    // Starts land at 0s, 2s, and 4s: two waits of 2s each.
    expect(waits).toEqual([2000, 2000]);
    expect(nowMs).toBe(4000);
  });
});

describe("CodeforcesClient", () => {
  it("calls the API with lang=en and a descriptive user agent, then strips unused fields", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(String(input));
      expect(url.pathname).toBe("/api/user.info");
      expect(url.searchParams.get("lang")).toBe("en");
      expect(url.searchParams.get("handles")).toBe("tourist");
      expect(new Headers(init?.headers).get("User-Agent")).toContain("Trio");
      return jsonResponse({
        status: "OK",
        result: [{ handle: "tourist", rating: 3800, avatar: "https://example.test/a.png" }],
      });
    });
    const { client } = createTestClient(fetchMock as unknown as typeof fetch);

    const users = await client.get("user.info", cfUserInfoResultSchema, { handles: "tourist" });

    expect(users).toEqual([{ handle: "tourist", rating: 3800 }]);
  });

  it("retries rate-limited responses with backoff, then succeeds", async () => {
    let calls = 0;
    const fetchMock = vi.fn(async () => {
      calls += 1;
      return calls <= 2
        ? jsonResponse({ status: "FAILED", comment: "Call limit exceeded" })
        : jsonResponse({ status: "OK", result: [{ handle: "tourist" }] });
    });
    const { client, sleeps } = createTestClient(fetchMock as unknown as typeof fetch);

    const users = await client.get("user.info", cfUserInfoResultSchema, { handles: "tourist" });

    expect(users).toEqual([{ handle: "tourist" }]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(sleeps).toEqual([2000, 4000]);
  });

  it("gives up after the retry budget with CFRateLimited", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ status: "FAILED", comment: "Call limit exceeded" }),
    );
    const { client } = createTestClient(fetchMock as unknown as typeof fetch);

    await expect(
      client.get("user.info", cfUserInfoResultSchema, { handles: "tourist" }),
    ).rejects.toBeInstanceOf(CFRateLimited);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("keeps the upstream comment out of the error message", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ status: "FAILED", comment: "handle: not found" }),
    );
    const { client } = createTestClient(fetchMock as unknown as typeof fetch);

    const error = await client
      .get("user.info", cfUserInfoResultSchema, { handles: "missing" })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(CFBadResponse);
    expect((error as CFBadResponse).comment).toBe("handle: not found");
    expect((error as CFBadResponse).message).not.toContain("not found");
  });

  it("throws CFUnavailable on network errors and non-2xx responses", async () => {
    const networkFailure = createTestClient(
      vi.fn(async () => {
        throw new TypeError("fetch failed");
      }) as unknown as typeof fetch,
    );
    await expect(
      networkFailure.client.get("user.info", cfUserInfoResultSchema, { handles: "tourist" }),
    ).rejects.toBeInstanceOf(CFUnavailable);

    const serverError = createTestClient(
      vi.fn(async () => jsonResponse({ error: "boom" }, 503)) as unknown as typeof fetch,
    );
    await expect(
      serverError.client.get("user.info", cfUserInfoResultSchema, { handles: "tourist" }),
    ).rejects.toBeInstanceOf(CFUnavailable);
  });

  it("throws CFBadResponse on non-JSON bodies and unexpected result shapes", async () => {
    const htmlBody = createTestClient(
      vi.fn(async () => new Response("<html>blocked</html>", { status: 200 })) as unknown as typeof fetch,
    );
    await expect(
      htmlBody.client.get("user.info", cfUserInfoResultSchema, { handles: "tourist" }),
    ).rejects.toBeInstanceOf(CFBadResponse);

    const wrongShape = createTestClient(
      vi.fn(async () =>
        jsonResponse({ status: "OK", result: [{ handle: 42 }] }),
      ) as unknown as typeof fetch,
    );
    await expect(
      wrongShape.client.get("user.info", cfUserInfoResultSchema, { handles: "tourist" }),
    ).rejects.toBeInstanceOf(CFBadResponse);
  });
});
