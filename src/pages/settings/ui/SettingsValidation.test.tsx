import { useState } from "react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { HttpResponse, http as mswHttp } from "msw";
import { env } from "@/shared/config";
import { ToastProvider } from "@/shared/ui/Toast";
import { SessionContext } from "@/entities/session";
import type { Session } from "@/entities/session";
import { server } from "../../../../tests/mswServer";
import { SettingsGeneralPage } from "./SettingsGeneralPage";
import { SettingsRulesPage } from "./SettingsRulesPage";

const ADMIN_SESSION: Session = {
  userId: "user_mock_1",
  email: "reviewer@hs-copilot.test",
  workspaceId: "workspace_mock_1",
  name: "Sam Rivera",
  workspaceName: "Sample workspace",
  role: "admin",
};

function renderPage(page: ReactNode) {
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
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider durationMs={{ default: 300, withAction: 800 }}>
        <TestSessionProvider>
          <MemoryRouter>{page}</MemoryRouter>
        </TestSessionProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe("SettingsRulesPage - threshold checks", () => {
  it("refuses a review threshold above the highlight threshold", async () => {
    const user = userEvent.setup();
    renderPage(<SettingsRulesPage />);
    const highlight = await screen.findByLabelText("Highlight for approval above (%)");
    const reviewBelow = screen.getByLabelText("Require review below (%)");

    await user.clear(highlight);
    await user.type(highlight, "70");
    await user.clear(reviewBelow);
    await user.type(reviewBelow, "85");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(screen.getByText("Must not be higher than the highlight value.")).toBeInTheDocument();
  });

  it("refuses an empty threshold instead of saving it as 0", async () => {
    const user = userEvent.setup();
    renderPage(<SettingsRulesPage />);
    const highlight = await screen.findByLabelText("Highlight for approval above (%)");

    await user.clear(highlight);
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(screen.getByText("Enter a value from 0 to 100.")).toBeInTheDocument();
  });

  it("refuses a negative number", async () => {
    const user = userEvent.setup();
    renderPage(<SettingsRulesPage />);
    const reviewBelow = await screen.findByLabelText("Require review below (%)");

    await user.clear(reviewBelow);
    await user.type(reviewBelow, "-5");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(screen.getByText("Enter a value from 0 to 100.")).toBeInTheDocument();
  });
});

describe("SettingsGeneralPage - name limits", () => {
  it("refuses an empty or over-long workspace name and sends a trimmed one", async () => {
    const user = userEvent.setup();
    let sent: unknown;
    server.use(
      mswHttp.patch(`${env.apiBaseUrl}/workspace`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({
          id: "workspace_mock_1",
          name: "Northwind",
          defaultJurisdiction: "US_HTS",
          plan: "team",
          limits: {
            classifications: { limit: 1300, period: "month" },
            seats: 5,
            batch: { uploadsPerMonth: 10, maxRows: 500 },
            secondApprover: true,
            auditRetentionDays: 730,
          },
          usage: { classificationsUsed: 0, batchUploadsUsed: 0, seatsUsed: 1 },
        });
      }),
    );
    renderPage(<SettingsGeneralPage />);
    const name = await screen.findByLabelText("Workspace name");
    const save = screen.getAllByRole("button", { name: "Save changes" })[0];

    await user.clear(name);
    await user.type(name, "   ");
    await user.click(save);
    expect(screen.getByText("Enter a name from 1 to 80 characters.")).toBeInTheDocument();
    expect(sent).toBeUndefined();

    await user.clear(name);
    await user.click(name);
    await user.paste("x".repeat(81));
    await user.click(save);
    expect(screen.getByText("Enter a name from 1 to 80 characters.")).toBeInTheDocument();

    await user.clear(name);
    await user.type(name, "  Northwind  ");
    await user.click(save);
    await screen.findByText("Settings saved");
    expect(sent).toEqual({ name: "Northwind", defaultJurisdiction: "US_HTS" });
  });

  it("refuses a display name over 100 characters", async () => {
    const user = userEvent.setup();
    renderPage(<SettingsGeneralPage />);
    // Wait for the workspace card too, so both Save buttons are in place.
    await screen.findByLabelText("Workspace name");
    const display = await screen.findByLabelText("Display name");

    await user.clear(display);
    await user.click(display);
    await user.paste("n".repeat(101));
    await user.click(screen.getAllByRole("button", { name: "Save changes" })[1]);

    expect(screen.getByText("Use 100 characters or fewer.")).toBeInTheDocument();
  });
});
