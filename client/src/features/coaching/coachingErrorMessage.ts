import { ApiError } from "../../services/api";

export function coachingErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return "Your session expired. Log in again.";
    }

    if (error.status === 403) {
      return "Only the group owner can do that.";
    }

    if (error.status === 404) {
      return "That item was not found, or you don't have access to it.";
    }

    if (error.status === 409) {
      return error.message;
    }

    if (error.status === 400) {
      return "Check the form and try again.";
    }

    if (error.status === 429) {
      return "Too many requests. Try again in a moment.";
    }
  }

  return "Something went wrong. Try again.";
}
