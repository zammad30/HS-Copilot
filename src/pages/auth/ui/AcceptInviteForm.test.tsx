import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http as mswHttp } from "msw";
import { env } from "@/shared/config";
import { SessionContext } from "@/entities/session";
import { server } from "../../../../tests/mswServer";
import { AcceptInvitePage } from "./AcceptInvitePage";

const ACCEPT = `${env.apiBaseUrl}/auth/accept-invite`;

function renderPage(search: string, setSession = vi.fn()) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return {
    setSession,
    ...render(
      <QueryClientProvider client={queryClient}>
        <SessionContext.Provider value={{ session: null, setSession }}>
          <MemoryRouter initialEntries={[`/accept-invite${search}`]}>
            <Routes>
              <Route path="/accept-invite" element={<AcceptInvitePage />} />
              <Route path="/app" element={<div>App reached</div>} />
            </Routes>
          </MemoryRouter>
        </SessionContext.Provider>
      </QueryClientProvider>,
    ),
  };
}

function trackCalls() {
  const bodies: unknown[] = [];
  server.use(
    mswHttp.post(ACCEPT, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json(
        { session: { userId: "u", email: "n@b.co", workspaceId: "w", role: "analyst" } },
        { status: 201 },
      );
    }),
  );
  return bodies;
}

describe("AcceptInvitePage", () => {
  it.each([
    ["no token", ""],
    ["an empty token", "?token="],
    ["a blank token", "?token=%20%20"],
  ])("shows the invalid link state and never calls the API with %s", async (_name, search) => {
    const bodies = trackCalls();
    renderPage(search);

    expect(
      screen.getByRole("heading", { name: "This invite link isn’t valid" }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(bodies).toHaveLength(0);
  });

  it("sends the token exactly as decoded from the link, with the name and untrimmed password", async () => {
    const user = userEvent.setup();
    const bodies = trackCalls();
    const token = "a+b/c=d e";
    const { setSession } = renderPage(`?token=${encodeURIComponent(token)}`);

    await user.type(screen.getByLabelText("Full name"), "Alex Morgan");
    await user.type(screen.getByLabelText("Password"), " pass word ");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(screen.getByText("App reached")).toBeInTheDocument());
    expect(bodies).toEqual([{ token, name: "Alex Morgan", password: " pass word " }]);
    expect(setSession).toHaveBeenCalledWith(expect.objectContaining({ userId: "u" }));
  });

  it("validates name and password before sending", async () => {
    const user = userEvent.setup();
    const bodies = trackCalls();
    renderPage("?token=abc");

    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(screen.getByText("Enter your full name.")).toBeInTheDocument();
    expect(screen.getByText("Password must be at least 8 characters.")).toBeInTheDocument();
    expect(bodies).toHaveLength(0);
  });

  it("swaps to the invalid link state when the API says invalid_invite", async () => {
    const user = userEvent.setup();
    server.use(
      mswHttp.post(ACCEPT, () =>
        HttpResponse.json({ error: { code: "invalid_invite", message: "No" } }, { status: 400 }),
      ),
    );
    renderPage("?token=old");

    await user.type(screen.getByLabelText("Full name"), "Alex Morgan");
    await user.type(screen.getByLabelText("Password"), "longenoughpass");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      await screen.findByRole("heading", { name: "This invite link isn’t valid" }),
    ).toBeInTheDocument();
  });

  it("shows the wait time on a 429", async () => {
    const user = userEvent.setup();
    server.use(
      mswHttp.post(ACCEPT, () =>
        HttpResponse.json(
          { error: { code: "rate_limited", message: "x", details: { retryAfterSeconds: 45 } } },
          { status: 429 },
        ),
      ),
    );
    renderPage("?token=abc");

    await user.type(screen.getByLabelText("Full name"), "Alex Morgan");
    await user.type(screen.getByLabelText("Password"), "longenoughpass");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      await screen.findByText("Too many attempts. Try again in 45 seconds."),
    ).toBeInTheDocument();
  });

  it("titles the page", () => {
    renderPage("?token=abc");
    expect(document.title).toBe("Accept invite | HS Copilot");
  });
});
