import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http as mswHttp } from "msw";
import { env } from "@/shared/config";
import { http } from "@/shared/api";
import { server } from "../../../../tests/mswServer";
// The provider only restores through /me in real mode, whatever the local env files say.
vi.mock("@/shared/config", async () => {
  const actual = await vi.importActual<typeof import("@/shared/config")>("@/shared/config");
  return { ...actual, env: { ...actual.env, useMocks: false } };
});

import { SessionProvider } from "./SessionProvider";
import { useIsRestoringSession } from "./useIsRestoringSession";
import { useSession } from "./useSession";

function Probe() {
  const session = useSession();
  const isRestoring = useIsRestoringSession();
  if (isRestoring) return <p>restoring</p>;
  return <p>{session ? `signed in as ${session.name}` : "signed out"}</p>;
}

function renderProvider(queryClient = new QueryClient()) {
  return render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <Probe />
      </SessionProvider>
    </QueryClientProvider>,
  );
}

const ME_URL = `${env.apiBaseUrl}/me`;

describe("SessionProvider in real mode", () => {
  it("restores the session from GET /me after a reload", async () => {
    server.use(
      mswHttp.get(ME_URL, () =>
        HttpResponse.json({
          userId: "u1",
          email: "sam@hs-copilot.test",
          name: "Sam Rivera",
          workspaces: [{ id: "w1", name: "Sam's workspace", role: "admin" }],
        }),
      ),
    );

    renderProvider();

    expect(screen.getByText("restoring")).toBeInTheDocument();
    expect(await screen.findByText("signed in as Sam Rivera")).toBeInTheDocument();
  });

  it("settles as signed out on a 401", async () => {
    server.use(
      mswHttp.get(ME_URL, () =>
        HttpResponse.json(
          { error: { code: "unauthenticated", message: "No session" } },
          { status: 401 },
        ),
      ),
    );

    renderProvider();

    expect(await screen.findByText("signed out")).toBeInTheDocument();
  });

  it("clears the session and the query cache when a later request gets 401 unauthenticated", async () => {
    server.use(
      mswHttp.get(ME_URL, () =>
        HttpResponse.json({
          userId: "u1",
          email: "sam@hs-copilot.test",
          name: "Sam Rivera",
          workspaces: [{ id: "w1", name: "W", role: "admin" }],
        }),
      ),
      mswHttp.get(`${env.apiBaseUrl}/workspace`, () =>
        HttpResponse.json(
          { error: { code: "unauthenticated", message: "Expired" } },
          { status: 401 },
        ),
      ),
    );
    const queryClient = new QueryClient();
    queryClient.setQueryData(["cached"], "value");
    const clearSpy = vi.spyOn(queryClient, "clear");

    renderProvider(queryClient);
    await screen.findByText("signed in as Sam Rivera");

    await http.get("/workspace").catch(() => {});

    await waitFor(() => expect(screen.getByText("signed out")).toBeInTheDocument());
    await waitFor(() => expect(clearSpy).toHaveBeenCalled());
  });
});
