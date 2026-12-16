import { ApiError } from "../../services/api";

export function authErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return "Invalid email or password.";
    }

    if (error.status === 403) {
      return "Request blocked. Reload the page and try again.";
    }

    if (error.status === 429) {
      return "Too many attempts. Try again later.";
    }

    if (error.status === 400) {
      return "Check the highlighted fields and try again.";
    }
  }

  return fallback;
}

export function changePasswordErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return "Your session expired. Log in again.";
    }

    if (error.status === 403) {
      return "Request blocked. Reload the page and try again.";
    }

    if (error.status === 429) {
      return "Too many attempts. Try again later.";
    }

    if (error.status === 400) {
      return "Check the highlighted fields and try again.";
    }
  }

  return "Unable to change password. Try again.";
}
