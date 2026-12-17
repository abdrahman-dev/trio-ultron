import { apiFetch, ApiError } from "../../services/api";

export interface AuthUser {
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
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput extends LoginInput {
  displayName: string;
}

export interface RegisterResult {
  message: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export function loginUser(input: LoginInput): Promise<AuthUser> {
  return apiFetch<AuthUser>("/auth/login", { method: "POST", body: input });
}

export function registerUser(input: RegisterInput): Promise<RegisterResult> {
  return apiFetch<RegisterResult>("/auth/register", { method: "POST", body: input });
}

export function changePassword(input: ChangePasswordInput): Promise<AuthUser> {
  return apiFetch<AuthUser>("/auth/change-password", { method: "POST", body: input });
}

export function updateLookingForTeam(lookingForTeam: boolean): Promise<AuthUser> {
  return apiFetch<AuthUser>("/users/me", { method: "PATCH", body: { lookingForTeam } });
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    return await apiFetch<AuthUser>("/auth/me");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }

    throw error;
  }
}

export async function logoutUser(): Promise<void> {
  try {
    await apiFetch<{ loggedOut: boolean }>("/auth/logout", {
      method: "POST",
      body: {},
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return;
    }

    throw error;
  }
}
