import { afterEach, describe, expect, it, vi } from "vitest";
import { HttpResponse, http as mswHttp } from "msw";
import { env } from "@/shared/config";
import { server } from "../../../tests/mswServer";
import { ApiError, http, setUnauthenticatedHandler } from "./http";
import { isServerUnavailableError } from "./errors";

const url = (path: string) => `${env.apiBaseUrl}${path}`;

afterEach(() => {
  setUnauthenticatedHandler(() => {});
  vi.restoreAllMocks();
});

describe("http", () => {
  it("resolves the mocked /health endpoint through the fetch wrapper", async () => {
    const result = await http.get<{ status: string }>("/health");
    expect(result.status).toBe("ok");
  });

  it("sends credentials with every request", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    await http.get("/health");

    expect(fetchSpy.mock.calls[0]?.[1]?.credentials).toBe("include");
  });

  it("sends a JSON content type only when there is a body", async () => {
    const contentTypes: (string | null)[] = [];
    server.use(
      mswHttp.post(url("/probe"), ({ request }) => {
        contentTypes.push(request.headers.get("content-type"));
        return HttpResponse.json({ ok: true });
      }),
    );

    await http.post("/probe");
    await http.post("/probe", { a: 1 });

    expect(contentTypes[0]).toBeNull();
    expect(contentTypes[1]).toBe("application/json");
  });

  it("reads retryAfterSeconds from the 429 body", async () => {
    server.use(
      mswHttp.post(url("/limited"), () =>
        HttpResponse.json(
          {
            error: {
              code: "rate_limited",
              message: "Slow down",
              details: { retryAfterSeconds: 42 },
            },
          },
          { status: 429, headers: { "Retry-After": "99" } },
        ),
      ),
    );

    const error = await http.post("/limited", {}).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe("rate_limited");
    expect((error as ApiError).retryAfterSeconds).toBe(42);
  });

  it("falls back to the Retry-After header on a 429", async () => {
    server.use(
      mswHttp.post(url("/limited"), () =>
        HttpResponse.json(
          { error: { code: "rate_limited", message: "Slow down" } },
          { status: 429, headers: { "Retry-After": "120" } },
        ),
      ),
    );

    const error = await http.post("/limited", {}).catch((caught: unknown) => caught);
    expect((error as ApiError).retryAfterSeconds).toBe(120);
  });

  it("calls the unauthenticated handler on a 401 unauthenticated, not on invalid_credentials", async () => {
    const handler = vi.fn();
    setUnauthenticatedHandler(handler);
    server.use(
      mswHttp.get(url("/expired"), () =>
        HttpResponse.json({ error: { code: "unauthenticated", message: "x" } }, { status: 401 }),
      ),
      mswHttp.post(url("/wrong"), () =>
        HttpResponse.json(
          { error: { code: "invalid_credentials", message: "x" } },
          { status: 401 },
        ),
      ),
    );

    await http.post("/wrong", {}).catch(() => {});
    expect(handler).not.toHaveBeenCalled();

    await http.get("/expired").catch(() => {});
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("turns a network failure into a network_error ApiError", async () => {
    server.use(mswHttp.get(url("/down"), () => HttpResponse.error()));

    const error = await http.get("/down").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe("network_error");
    expect(isServerUnavailableError(error)).toBe(true);
  });
});

describe("isServerUnavailableError", () => {
  it("counts 502, 503, 504 and an envelope-less 5xx, but not a real API 500", () => {
    const make = (status: number, code: string) => new ApiError("x", { code, status });
    expect(isServerUnavailableError(make(503, "service_unavailable"))).toBe(true);
    expect(isServerUnavailableError(make(502, "unknown_error"))).toBe(true);
    expect(isServerUnavailableError(make(500, "unknown_error"))).toBe(true);
    expect(isServerUnavailableError(make(500, "internal_error"))).toBe(false);
    expect(isServerUnavailableError(make(401, "invalid_credentials"))).toBe(false);
    expect(isServerUnavailableError(new Error("x"))).toBe(false);
  });
});
