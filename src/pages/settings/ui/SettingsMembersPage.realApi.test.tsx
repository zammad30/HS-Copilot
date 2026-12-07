import { useState } from "react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { HttpResponse, http as mswHttp } from "msw";
import { env } from "@/shared/config";
import { ToastProvider } from "@/shared/ui/Toast";
import { SessionContext } from "@/entities/session";
import type { Session } from "@/entities/session";
import { memberKeys } from "@/entities/member";
import { server } from "../../../../tests/mswServer";
import { SettingsMembersPage } from "./SettingsMembersPage";

const ADMIN_SESSION: Session = {
  userId: "user_mock_1",
  email: "reviewer@hs-copilot.test",
  workspaceId: "workspace_mock_1",
  name: "Sam Rivera",
  workspaceName: "Sample workspace",
  role: "admin",
};

function renderPage() {
  function TestSessionProvider({ children }: { children: ReactNode }) {
    const [current, setSession] = useState<Session | null>(ADMIN_SESSION);
    return (
      <SessionContext.Provider value={{ session: current, setSession }}>
        {children}
      </SessionContext.Provider>
    );
  }

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider durationMs={{ default: 300, withAction: 800 }}>
        <TestSessionProvider>
          <MemoryRouter>
            <SettingsMembersPage />
          </MemoryRouter>
        </TestSessionProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { queryClient, ...view };
}

async function inviteViaDialog(user: ReturnType<typeof userEvent.setup>, email: string) {
  await user.click(screen.getByRole("button", { name: "Invite member" }));
  const dialog = await screen.findByRole("dialog", { name: "Invite member" });
  await user.type(within(dialog).getByLabelText("Email"), email);
  await user.click(within(dialog).getByRole("button", { name: "Send invite" }));
}

describe("SettingsMembersPage - real API behavior", () => {
  it("asks for up to 500 members in one page", async () => {
    let requestedUrl = "";
    server.use(
      mswHttp.get(`${env.apiBaseUrl}/members`, ({ request }) => {
        requestedUrl = request.url;
        return HttpResponse.json({ items: [], total: 0, page: 1, pageSize: 500 });
      }),
    );
    renderPage();

    await screen.findByRole("button", { name: "Invite member" });
    await vi.waitFor(() => expect(requestedUrl).toContain("pageSize=500"));
  });

  it("shows the invite link once, copies it, and never keeps the token in the members cache", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    server.use(
      mswHttp.post(`${env.apiBaseUrl}/members/invite`, () =>
        HttpResponse.json(
          {
            id: "member_new",
            name: "new.hire@northwind.example",
            email: "new.hire@northwind.example",
            role: "analyst",
            status: "invited",
            inviteToken: "tok+en/1=",
          },
          { status: 201 },
        ),
      ),
    );
    const { queryClient } = renderPage();
    await screen.findByText("Alex Morgan");

    await inviteViaDialog(user, "new.hire@northwind.example");

    const dialog = await screen.findByRole("dialog", { name: "Invite link" });
    const link = `${window.location.origin}/accept-invite?token=tok%2Ben%2F1%3D`;
    expect(within(dialog).getByLabelText("Invite link")).toHaveValue(link);
    expect(dialog).toHaveTextContent("It is shown once");

    await user.click(within(dialog).getByRole("button", { name: "Copy link" }));
    expect(writeText).toHaveBeenCalledWith(link);

    const cached = queryClient.getQueryData(memberKeys.list());
    expect(JSON.stringify(cached)).toContain("new.hire@northwind.example");
    expect(JSON.stringify(cached)).not.toContain("tok+en/1=");

    await user.click(within(dialog).getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("dialog", { name: "Invite link" })).not.toBeInTheDocument();
  });

  it("falls back to a plain toast when the API issues no token", async () => {
    const user = userEvent.setup();
    server.use(
      mswHttp.post(`${env.apiBaseUrl}/members/invite`, () =>
        HttpResponse.json(
          {
            id: "member_new",
            name: "x@y.example",
            email: "x@y.example",
            role: "analyst",
            status: "invited",
          },
          { status: 201 },
        ),
      ),
    );
    renderPage();
    await screen.findByText("Alex Morgan");

    await inviteViaDialog(user, "x@y.example");

    expect(await screen.findByRole("status")).toHaveTextContent("Invitation sent");
    expect(screen.queryByRole("dialog", { name: "Invite link" })).not.toBeInTheDocument();
  });

  it("says the account and its sessions are deleted when removing an active member", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Jordan Lee");

    await user.click(screen.getByRole("button", { name: "Actions for Jordan Lee" }));
    await user.click(await screen.findByRole("menuitem", { name: "Remove" }));

    const dialog = await screen.findByRole("dialog", { name: "Remove member?" });
    expect(dialog).toHaveTextContent("Their account and its sessions are deleted");
  });

  it("explains cannot_modify_self when the API refuses a role change", async () => {
    const user = userEvent.setup();
    server.use(
      mswHttp.patch(`${env.apiBaseUrl}/members/:id`, () =>
        HttpResponse.json(
          { error: { code: "cannot_modify_self", message: "No" } },
          { status: 409 },
        ),
      ),
    );
    renderPage();
    await screen.findByText("Mina Patel");

    await user.selectOptions(screen.getByLabelText("Role for Mina Patel"), "admin");

    expect(await screen.findByRole("status")).toHaveTextContent(
      "You can't change or remove your own account.",
    );
  });

  it("explains last_admin when the API refuses a removal", async () => {
    const user = userEvent.setup();
    server.use(
      mswHttp.delete(`${env.apiBaseUrl}/members/:id`, () =>
        HttpResponse.json({ error: { code: "last_admin", message: "No" } }, { status: 409 }),
      ),
    );
    renderPage();
    await screen.findByText("Jordan Lee");

    await user.click(screen.getByRole("button", { name: "Actions for Jordan Lee" }));
    await user.click(await screen.findByRole("menuitem", { name: "Remove" }));
    const dialog = await screen.findByRole("dialog", { name: "Remove member?" });
    await user.click(within(dialog).getByRole("button", { name: "Remove" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "You can't remove or demote the last admin.",
    );
  });
});
