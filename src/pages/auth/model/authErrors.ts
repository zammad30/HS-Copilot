import { ApiError, isServerUnavailableError } from "@/shared/api";
import { formatWait } from "@/shared/lib/formatDate";

export const WAKING_MESSAGE = "The server is waking up. Try again in a minute.";

export function isRateLimited(error: unknown): boolean {
  return error instanceof ApiError && error.code === "rate_limited";
}

/** True for failures a second attempt with the same input can fix, so the form keeps the password. */
export function isRetryableAuthError(error: unknown): boolean {
  return isServerUnavailableError(error) || isRateLimited(error);
}

/** Banner copy for a failed auth request: server asleep, rate limited (with the wait), else the form's own copy. */
export function authErrorMessage(error: unknown, fallback: string): string {
  if (isServerUnavailableError(error)) return WAKING_MESSAGE;
  if (isRateLimited(error)) {
    const wait = (error as ApiError).retryAfterSeconds;
    return wait === undefined
      ? "Too many attempts. Try again in a few minutes."
      : `Too many attempts. Try again in ${formatWait(wait)}.`;
  }
  return fallback;
}

export function isEmailTaken(error: unknown): boolean {
  return error instanceof ApiError && error.code === "email_taken";
}

export function isInvalidInvite(error: unknown): boolean {
  return error instanceof ApiError && error.code === "invalid_invite";
}
