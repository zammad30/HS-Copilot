import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router";
import { HttpResponse, http as mswHttp } from "msw";
import { env } from "@/shared/config";
import { ToastProvider } from "@/shared/ui/Toast";
import { SessionContext } from "@/entities/session";
import type { Session } from "@/entities/session";
import { server } from "../../../../tests/mswServer";
import { ClassificationDetailPage } from "./ClassificationDetailPage";

const PENDING_RECORD = {
  id: "cls_pending",
  workspaceId: "workspace_1",
  description: "Wireless earbuds with charging case",
  attributes: {},
  jurisdiction: "US_HTS",
  suggestedCode: "",
  overridden: false,
  confidence: 0,
  status: "pending",
  candidates: [],
  evidence: [],
  auditTrail: [],
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
  createdBy: "Sam Rivera",
  expiresAt: "2027-11-01T00:00:00.000Z",
  agentRunId: "run_9",
};

function ProgressProbe() {
  const location = useLocation();
  return <p data-testid="location">{`${location.pathname}${location.search}`}</p>;
}

function renderPage(id: string, role?: Session["role"]) {
  const router = createMemoryRouter(
    [
      { path: "/app/classifications/:id", Component: ClassificationDetailPage },
      { path: "/app/classify/new", Component: ProgressProbe },
    ],
    { initialEntries: [`/app/classifications/${id}`] },
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <SessionContext.Provider
        value={{
          session: { userId: "u", email: "a@b.co", workspaceId: "w", role },
          setSession: () => {},
        }}
      >
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </SessionContext.Provider>
    </QueryClientProvider>,
  );
}

describe("ClassificationDetailPage - record with no result yet", () => {
  it("shows Pending, disables every decision and links to the run's progress", async () => {
    const user = userEvent.setup();
    server.use(
      mswHttp.get(`${env.apiBaseUrl}/classifications/cls_pending`, () =>
        HttpResponse.json(PENDING_RECORD),
      ),
    );
    renderPage("cls_pending");

    await screen.findByRole("heading", { level: 1, name: PENDING_RECORD.description });
    expect(screen.getAllByText("Pending").length).toBeGreaterThan(0);
    for (const name of ["Approve", "Override code", "Reject", "Ask for more info"]) {
      expect(screen.getByRole("button", { name })).toBeDisabled();
    }
    expect(
      screen.getByText("Decisions are available when the research finishes."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Copy code" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "View progress" }));
    expect(screen.getByTestId("location")).toHaveTextContent("/app/classify/new?run=run_9");
  });
});

describe("ClassificationDetailPage - analyst role", () => {
  it("disables the decision buttons and says why", async () => {
    renderPage("cls_008", "analyst");

    await screen.findByRole("heading", { level: 1 });
    expect(screen.getByRole("button", { name: /Approve/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Reject" })).toBeDisabled();
    expect(screen.getByText("Only reviewers and admins can make decisions.")).toBeInTheDocument();
  });
});

describe("ClassificationDetailPage - refused decision", () => {
  it("explains a 403 from the API", async () => {
    const user = userEvent.setup();
    server.use(
      mswHttp.post(`${env.apiBaseUrl}/classifications/cls_008/decision`, () =>
        HttpResponse.json({ error: { code: "forbidden", message: "No" } }, { status: 403 }),
      ),
    );
    renderPage("cls_008", "reviewer");

    await user.click(await screen.findByRole("button", { name: /Approve 6404/ }));

    expect(
      await screen.findByText("Only reviewers and admins can make decisions."),
    ).toBeInTheDocument();
  });
});
