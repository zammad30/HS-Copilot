import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";
import { HttpResponse, http as mswHttp } from "msw";
import { env } from "@/shared/config";
import { server } from "../../../../tests/mswServer";
import { ClassifyNewPage } from "./ClassifyNewPage";

const STEPS = (state: "failed" | "active") => [
  { id: "extract", title: "Extract product attributes", detail: "Done", state: "done" },
  { id: "search", title: "Search tariff headings", detail: "Searching", state },
  { id: "notes", title: "Apply heading notes", detail: "Waiting", state: "waiting" },
  { id: "rank", title: "Rank candidates", detail: "Waiting", state: "waiting" },
];

const FAILED_RUN = {
  id: "run_1",
  classificationId: "cls_1",
  steps: STEPS("failed"),
  error: { code: "ai_service_timeout", message: "The AI service took too long to answer." },
};

const RETRIED_RUN = { id: "run_1", classificationId: "cls_1", steps: STEPS("active") };

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(
    [
      { path: "/app/classify/new", Component: ClassifyNewPage },
      { path: "/app/classifications/:id", Component: () => <p>Detail</p> },
    ],
    { initialEntries: ["/app/classify/new?run=run_1"] },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe("ClassifyNewPage - failed run", () => {
  it("shows the failure, stops polling, and retries through POST /agent-runs/:id/retry", async () => {
    const user = userEvent.setup();
    let gets = 0;
    let retries = 0;
    server.use(
      mswHttp.get(`${env.apiBaseUrl}/agent-runs/run_1`, () => {
        gets += 1;
        return HttpResponse.json(retries === 0 ? FAILED_RUN : RETRIED_RUN);
      }),
      mswHttp.post(`${env.apiBaseUrl}/agent-runs/run_1/retry`, () => {
        retries += 1;
        return HttpResponse.json(RETRIED_RUN);
      }),
    );
    renderPage();

    expect(await screen.findByText("The research stopped")).toBeInTheDocument();
    expect(screen.getByText(/The AI service took too long to answer\./)).toBeInTheDocument();
    expect(screen.queryByText("Working")).not.toBeInTheDocument();

    const getsBeforeWait = gets;
    await new Promise((resolve) => setTimeout(resolve, 1500));
    expect(gets).toBe(getsBeforeWait);

    await user.click(screen.getByRole("button", { name: "Try again" }));

    await waitFor(() => expect(retries).toBe(1));
    await waitFor(() => expect(screen.queryByText("The research stopped")).not.toBeInTheDocument());
    expect(screen.getByText("Working")).toBeInTheDocument();
  }, 15000);

  it("tells the user when the retry itself fails", async () => {
    const user = userEvent.setup();
    server.use(
      mswHttp.get(`${env.apiBaseUrl}/agent-runs/run_1`, () => HttpResponse.json(FAILED_RUN)),
      mswHttp.post(`${env.apiBaseUrl}/agent-runs/run_1/retry`, () =>
        HttpResponse.json({ error: { code: "invalid_state", message: "No" } }, { status: 409 }),
      ),
    );
    renderPage();

    await user.click(await screen.findByRole("button", { name: "Try again" }));

    expect(await screen.findByText("We couldn’t retry. Try again.")).toBeInTheDocument();
    expect(screen.getByText("The research stopped")).toBeInTheDocument();
  });
});
