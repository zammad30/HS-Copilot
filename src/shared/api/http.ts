import type { z } from "zod";
import { env } from "@/shared/config";

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;
  /** Seconds to wait before retrying, set on a 429 from the body or the Retry-After header. */
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    options: { code: string; status: number; details?: unknown; retryAfterSeconds?: number },
  ) {
    super(message);
    this.name = "ApiError";
    this.code = options.code;
    this.status = options.status;
    this.details = options.details;
    this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

/** Codes for failures that never produced a response from the API. Status is 0. */
export const NETWORK_ERROR_CODE = "network_error";
export const TIMEOUT_ERROR_CODE = "timeout";

type AuthHeaderProvider = () => Record<string, string>;

let authHeaderProvider: AuthHeaderProvider = () => ({});

export function setAuthHeaderProvider(provider: AuthHeaderProvider): void {
  authHeaderProvider = provider;
}

type UnauthenticatedHandler = () => void;

let unauthenticatedHandler: UnauthenticatedHandler = () => {};

/** Registered once by the session layer: runs when the API says the session is gone (401 `unauthenticated`). */
export function setUnauthenticatedHandler(handler: UnauthenticatedHandler): void {
  unauthenticatedHandler = handler;
}

/** A file response (the CSV export): the bytes plus the headers the caller may need. */
export interface DownloadedFile {
  blob: Blob;
  headers: Headers;
}

interface RequestOptions {
  responseType?: "json" | "blob";
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

interface ErrorPayload {
  error?: { code?: string; message?: string; details?: unknown };
}

function retryAfterFrom(response: Response, details: unknown): number | undefined {
  if (typeof details === "object" && details !== null && "retryAfterSeconds" in details) {
    const value = (details as { retryAfterSeconds: unknown }).retryAfterSeconds;
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) return value;
  }
  const header = Number(response.headers.get("Retry-After"));
  return Number.isFinite(header) && header > 0 ? header : undefined;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  // FormData (multipart uploads) is sent as-is: the browser sets its own
  // Content-Type with the multipart boundary, so JSON headers/stringify
  // would break it.
  const isFormData = options.body instanceof FormData;
  const hasJsonBody = options.body !== undefined && !isFormData;

  let response: Response;
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      method: options.method ?? "GET",
      // The session is an HttpOnly cookie, so every call carries credentials.
      credentials: "include",
      // Content-Type only when there is a JSON body: a bodyless POST must not claim one.
      headers: {
        ...(hasJsonBody ? { "Content-Type": "application/json" } : {}),
        ...authHeaderProvider(),
      },
      body: hasJsonBody
        ? JSON.stringify(options.body)
        : isFormData
          ? (options.body as FormData)
          : undefined,
      signal: options.signal,
    });
  } catch (error) {
    // A caller-initiated abort (query cancellation) is not a failure to report.
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new ApiError("The request timed out.", { code: TIMEOUT_ERROR_CODE, status: 0 });
    }
    throw new ApiError("The server could not be reached.", {
      code: NETWORK_ERROR_CODE,
      status: 0,
    });
  }

  // A successful file response is not JSON; an error response always is, even on a file route.
  if (response.ok && options.responseType === "blob") {
    return { blob: await response.blob(), headers: response.headers } as T;
  }

  const payload: unknown = await response.json().catch(() => undefined);

  if (!response.ok) {
    const { error } = (payload as ErrorPayload) ?? {};
    const code = error?.code ?? "unknown_error";
    if (response.status === 401 && code === "unauthenticated") unauthenticatedHandler();
    throw new ApiError(error?.message ?? response.statusText, {
      code,
      status: response.status,
      details: error?.details,
      retryAfterSeconds:
        response.status === 429 ? retryAfterFrom(response, error?.details) : undefined,
    });
  }

  return payload as T;
}

export const http = {
  get: <T>(path: string, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "GET" }),
  getFile: (path: string, options?: Omit<RequestOptions, "method" | "body" | "responseType">) =>
    request<DownloadedFile>(path, { ...options, method: "GET", responseType: "blob" }),
  post: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "POST", body }),
  patch: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "PATCH", body }),
  put: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "PUT", body }),
  delete: <T>(path: string, options?: Omit<RequestOptions, "method" | "body">) =>
    request<T>(path, { ...options, method: "DELETE" }),
};

export function parseResponse<T>(schema: z.ZodType<T>, data: unknown): T {
  return schema.parse(data);
}
