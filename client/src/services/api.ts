export interface ApiErrorBody {
  code: string;
  message: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfterSeconds: number | null;

  constructor(
    status: number,
    code: string,
    message: string,
    retryAfterSeconds: number | null = null,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();

  if (text.length === 0) {
    return undefined;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function parseError(status: number, payload: unknown): ApiError {
  const retryAfterSeconds =
    isRecord(payload) && typeof payload.retryAfterSeconds === "number"
      ? payload.retryAfterSeconds
      : null;

  if (isRecord(payload) && isRecord(payload.error)) {
    const { code, message } = payload.error;

    if (typeof code === "string" && typeof message === "string") {
      return new ApiError(status, code, message, retryAfterSeconds);
    }
  }

  return new ApiError(status, "REQUEST_FAILED", "Request failed", retryAfterSeconds);
}

export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const method = options.method ?? "GET";
  const headers = new Headers({ Accept: "application/json" });

  if (method !== "GET") {
    headers.set("Content-Type", "application/json");
    headers.set("X-Requested-With", "XMLHttpRequest");
  }

  const response = await fetch(`/api/v1${path}`, {
    method,
    headers,
    credentials: "include",
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
  });

  const payload = await readJson(response);

  if (!response.ok) {
    throw parseError(response.status, payload);
  }

  if (!isRecord(payload) || !("data" in payload)) {
    throw new ApiError(response.status, "INVALID_RESPONSE", "Unexpected response from the server");
  }

  return payload.data as T;
}
