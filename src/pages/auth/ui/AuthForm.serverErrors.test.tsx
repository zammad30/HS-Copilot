import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http as mswHttp } from "msw";
import { env } from "@/shared/config";
import { SessionContext } from "@/entities/session";
import { server } from "../../../../tests/mswServer";
import { AuthForm } from "./AuthForm";
import type { AuthMode } from "./AuthForm";

const WAKING = "The server is waking up. Try again in a minute.";

function renderAuthForm(mode: AuthMode) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <SessionContext.Provider value={{ session: null, setSession: vi.fn() }}>
        <MemoryRouter initialEntries={[`/${mode}`]}>
          <Routes>
            <Route path={`/${mode}`} element={<AuthForm mode={mode} />} />
          </Routes>
        </MemoryRouter>
      </SessionContext.Provider>
    </QueryClientProvider>,
  );
}

async function fillSignIn(user: ReturnType<typeof userEvent.setup>, password = " secret pass ") {
  await user.type(screen.getByLabelText("Work email"), "alex@company.com");
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

const SIGN_IN = `${env.apiBaseUrl}/auth/sign-in`;
const SIGN_UP = `${env.apiBaseUrl}/auth/sign-up`;

describe("AuthForm - server failures", () => {
  it("sends the password exactly as typed, spaces included", async () => {
    const user = userEvent.setup();
    let sent: { password?: string } = {};
    server.use(
      mswHttp.post(SIGN_IN, async ({ request }) => {
        sent = (await request.json()) as { password?: string };
        return HttpResponse.json({ session: { userId: "u", email: "a@b.co", workspaceId: "w" } });
      }),
    );
    renderAuthForm("sign-in");

    await fillSignIn(user, "  two spaces  ");

    await waitFor(() => expect(sent.password).toBe("  two spaces  "));
  });

  it("shows the waking message on a 503 and keeps the password so the form can be retried", async () => {
    const user = userEvent.setup();
    server.use(
      mswHttp.post(SIGN_IN, () =>
        HttpResponse.json(
          { error: { code: "service_unavailable", message: "Down" } },
          { status: 503 },
        ),
      ),
    );
    renderAuthForm("sign-in");

    await fillSignIn(user, "hunter2hunter2");

    expect(await screen.findByText(WAKING)).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveValue("hunter2hunter2");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  it("shows the waking message on a network error", async () => {
    const user = userEvent.setup();
    server.use(mswHttp.post(SIGN_IN, () => HttpResponse.error()));
    renderAuthForm("sign-in");

    await fillSignIn(user);

    expect(await screen.findByText(WAKING)).toBeInTheDocument();
  });

  it("shows the waking message on a sign-up network error too", async () => {
    const user = userEvent.setup();
    server.use(mswHttp.post(SIGN_UP, () => HttpResponse.error()));
    renderAuthForm("sign-up");

    await user.type(screen.getByLabelText("Full name"), "Alex Morgan");
    await user.type(screen.getByLabelText("Work email"), "alex@company.com");
    await user.type(screen.getByLabelText("Password"), "longenoughpass");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText(WAKING)).toBeInTheDocument();
  });

  it("shows the wait time on a 429", async () => {
    const user = userEvent.setup();
    server.use(
      mswHttp.post(SIGN_IN, () =>
        HttpResponse.json(
          {
            error: {
              code: "rate_limited",
              message: "Too many requests",
              details: { retryAfterSeconds: 600 },
            },
          },
          { status: 429, headers: { "Retry-After": "600" } },
        ),
      ),
    );
    renderAuthForm("sign-in");

    await fillSignIn(user, "hunter2hunter2");

    expect(
      await screen.findByText("Too many attempts. Try again in 10 minutes."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveValue("hunter2hunter2");
  });

  it("keeps the credentials banner and clears the password on invalid_credentials", async () => {
    const user = userEvent.setup();
    server.use(
      mswHttp.post(SIGN_IN, () =>
        HttpResponse.json(
          { error: { code: "invalid_credentials", message: "Wrong" } },
          { status: 401 },
        ),
      ),
    );
    renderAuthForm("sign-in");

    await fillSignIn(user, "hunter2hunter2");

    expect(
      await screen.findByText(
        "We couldn't sign you in. Check your email and password and try again.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveValue("");
  });

  it("shows an inline email error on email_taken at sign-up", async () => {
    const user = userEvent.setup();
    server.use(
      mswHttp.post(SIGN_UP, () =>
        HttpResponse.json({ error: { code: "email_taken", message: "Taken" } }, { status: 409 }),
      ),
    );
    renderAuthForm("sign-up");

    await user.type(screen.getByLabelText("Full name"), "Alex Morgan");
    await user.type(screen.getByLabelText("Work email"), "alex@company.com");
    await user.type(screen.getByLabelText("Password"), "longenoughpass");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      await screen.findByText("An account with this email already exists. Sign in instead."),
    ).toBeInTheDocument();
  });

  it("rejects a password over 128 characters before sending", async () => {
    const user = userEvent.setup();
    renderAuthForm("sign-in");

    await fillSignIn(user, "x".repeat(129));

    expect(screen.getByText("Password must be at most 128 characters.")).toBeInTheDocument();
  });

  it("explains that password reset is disabled in this demo", () => {
    renderAuthForm("reset");
    expect(screen.getByText("Password reset is disabled in this demo.")).toBeInTheDocument();
  });
});
