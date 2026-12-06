import { ApiError, NETWORK_ERROR_CODE, TIMEOUT_ERROR_CODE } from "./http";

/**
 * True when the API (or the dev proxy in front of it) did not answer usefully: no connection,
 * a timeout, a 502/503/504, or a 5xx with no error envelope (a proxy error page). A real API
 * 500 always carries the `internal_error` envelope, so it is not counted as "waking up".
 */
export function isServerUnavailableError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (error.code === NETWORK_ERROR_CODE || error.code === TIMEOUT_ERROR_CODE) return true;
  if (error.status === 502 || error.status === 503 || error.status === 504) return true;
  return error.status >= 500 && error.code === "unknown_error";
}
