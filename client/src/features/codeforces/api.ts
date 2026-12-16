import { apiFetch } from "../../services/api";

export interface Challenge {
  contestId: number;
  index: string;
  url: string;
  expiresAt: string;
}

export type SyncStatusValue = "IDLE" | "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED";

export interface SyncStatus {
  status: SyncStatusValue;
  lastSyncedAt: string | null;
  retryAfterSeconds: number;
  errorCode: string | null;
}

export function issueChallenge(handle: string): Promise<Challenge> {
  return apiFetch<Challenge>("/users/me/codeforces/challenge", {
    method: "POST",
    body: { handle },
  });
}

export function verifyHandle(): Promise<{ verified: true; handle: string }> {
  return apiFetch<{ verified: true; handle: string }>("/users/me/codeforces/verify", {
    method: "POST",
    body: {},
  });
}

export function startSync(): Promise<{ id: string; status: "QUEUED" }> {
  return apiFetch<{ id: string; status: "QUEUED" }>("/users/me/sync", {
    method: "POST",
    body: {},
  });
}

export function getSyncStatus(): Promise<SyncStatus> {
  return apiFetch<SyncStatus>("/users/me/sync/status");
}
