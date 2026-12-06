import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";

const envState = vi.hoisted(() => ({ useMocks: false }));
const getMock = vi.hoisted(() => vi.fn());

vi.mock("@/shared/config", async () => {
  const actual = await vi.importActual<typeof import("@/shared/config")>("@/shared/config");
  return {
    ...actual,
    env: {
      ...actual.env,
      get useMocks() {
        return envState.useMocks;
      },
    },
  };
});

vi.mock("./http", async () => {
  const actual = await vi.importActual<typeof import("./http")>("./http");
  return { ...actual, http: { ...actual.http, get: getMock } };
});

// The test setup already loads the real hook through the MSW handlers, so each test loads a
// fresh copy (with its own "already pinged" flag) after the mocks above are in place.
async function loadHook() {
  vi.resetModules();
  const module = await import("./useWakeBackend");
  return module.useWakeBackend;
}

describe("useWakeBackend", () => {
  beforeEach(() => {
    envState.useMocks = false;
    getMock.mockReset();
    getMock.mockResolvedValue({ status: "ok" });
  });

  it("sends one GET /health on load in real mode", async () => {
    const useWakeBackend = await loadHook();
    const { rerender } = renderHook(() => useWakeBackend());
    rerender();
    expect(getMock).toHaveBeenCalledTimes(1);
    expect(getMock).toHaveBeenCalledWith("/health");
  });

  it("sends nothing in mock mode", async () => {
    envState.useMocks = true;
    const useWakeBackend = await loadHook();
    renderHook(() => useWakeBackend());
    expect(getMock).not.toHaveBeenCalled();
  });

  it("ignores a failed ping without throwing", async () => {
    getMock.mockRejectedValue(new Error("down"));
    const useWakeBackend = await loadHook();
    expect(() => renderHook(() => useWakeBackend())).not.toThrow();
    await Promise.resolve();
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it("pings once per page load even across separate mounts", async () => {
    const useWakeBackend = await loadHook();
    renderHook(() => useWakeBackend());
    renderHook(() => useWakeBackend());
    expect(getMock).toHaveBeenCalledTimes(1);
  });
});
