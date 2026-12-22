import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { useBatch, useBatchItems } from "@/entities/batch";
import type { Batch } from "@/entities/batch";
import { useReviewRules } from "@/entities/review-rule";
import { useCanReview } from "@/entities/session";
import type { Classification } from "@/entities/classification";
import { useReviewDecision } from "@/features/review-decision";
import { useDeleteClassification } from "@/features/delete-classification";
import { ApiError } from "@/shared/api";
import { ToastProvider } from "@/shared/ui/Toast";
import { BatchReviewPage } from "./BatchReviewPage";
import { usePauseBatch, useResumeBatch, useBulkApprove } from "../api/useBatchControls";

vi.mock("@/entities/batch", async () => {
  const actual = await vi.importActual<typeof import("@/entities/batch")>("@/entities/batch");
  return { ...actual, useBatch: vi.fn(), useBatchItems: vi.fn() };
});
vi.mock("@/entities/session", async () => {
  const actual = await vi.importActual<typeof import("@/entities/session")>("@/entities/session");
  return { ...actual, useCanReview: vi.fn() };
});
vi.mock("@/entities/review-rule", async () => {
  const actual =
    await vi.importActual<typeof import("@/entities/review-rule")>("@/entities/review-rule");
  return { ...actual, useReviewRules: vi.fn() };
});
vi.mock("@/features/review-decision", async () => {
  const actual = await vi.importActual<typeof import("@/features/review-decision")>(
    "@/features/review-decision",
  );
  return { ...actual, useReviewDecision: vi.fn() };
});
vi.mock("@/features/delete-classification", () => ({ useDeleteClassification: vi.fn() }));
vi.mock("../api/useBatchControls", () => ({
  usePauseBatch: vi.fn(),
  useResumeBatch: vi.fn(),
  useBulkApprove: vi.fn(),
}));

const mockedUseBatch = vi.mocked(useBatch);
const mockedUseBatchItems = vi.mocked(useBatchItems);
const mockedUseReviewRules = vi.mocked(useReviewRules);
const mockedUseReviewDecision = vi.mocked(useReviewDecision);
const mockedUseDelete = vi.mocked(useDeleteClassification);
const mockedUsePause = vi.mocked(usePauseBatch);
const mockedUseResume = vi.mocked(useResumeBatch);
const mockedUseBulkApprove = vi.mocked(useBulkApprove);
const mockedUseCanReview = vi.mocked(useCanReview);

type BatchQueryResult = ReturnType<typeof useBatch>;
type ItemsQueryResult = ReturnType<typeof useBatchItems>;
type ReviewRulesQueryResult = ReturnType<typeof useReviewRules>;

function batchResult(overrides: Partial<BatchQueryResult>): BatchQueryResult {
  return {
    data: undefined,
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    ...overrides,
  } as BatchQueryResult;
}

function itemsResult(overrides: Partial<ItemsQueryResult>): ItemsQueryResult {
  return {
    data: undefined,
    isPending: false,
    isFetching: false,
    isError: false,
    ...overrides,
  } as ItemsQueryResult;
}

function makeBatch(overrides: Partial<Batch> = {}): Batch {
  return {
    id: "batch_1",
    filename: "june_apparel_import.csv",
    total: 10,
    classified: 4,
    failed: 0,
    status: "processing",
    jurisdiction: "US_HTS",
    startedAt: "2026-11-19T13:00:00.000Z",
    ...overrides,
  };
}

function makeClassification(overrides: Partial<Classification> = {}): Classification {
  return {
    id: "cls_1",
    workspaceId: "workspace_1",
    description: "Men's cotton T-shirt",
    attributes: {},
    jurisdiction: "US_HTS",
    suggestedCode: "6109.10",
    overridden: false,
    confidence: 95,
    status: "pending",
    candidates: [],
    evidence: [],
    auditTrail: [],
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    createdBy: "reviewer@hs-copilot.test",
    expiresAt: "2027-11-01T00:00:00.000Z",
    ...overrides,
  };
}

function reviewRulesResult(highlightAbove = 90): ReviewRulesQueryResult {
  return {
    data: {
      highlightAbove,
      requireReviewBelow: 80,
      requireClarifyingQuestion: true,
      requireOverrideReason: true,
      secondApproverChapters: [],
    },
    isPending: false,
  } as unknown as ReviewRulesQueryResult;
}

function renderPage(initialPath = "/app/batches/batch_1") {
  const router = createMemoryRouter(
    [
      { path: "/app/batches/:id", Component: BatchReviewPage },
      { path: "/app/batches/new", Component: () => <p>Upload page</p> },
    ],
    { initialEntries: [initialPath] },
  );
  return render(
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>,
  );
}

describe("BatchReviewPage", () => {
  beforeEach(() => {
    mockedUseCanReview.mockReturnValue(true);
    mockedUseReviewRules.mockReturnValue(reviewRulesResult());
    mockedUseReviewDecision.mockReturnValue({
      mutate: vi.fn(),
    } as unknown as ReturnType<typeof useReviewDecision>);
    mockedUseDelete.mockReturnValue({
      mutate: vi.fn(),
    } as unknown as ReturnType<typeof useDeleteClassification>);
    mockedUsePause.mockReturnValue({ mutate: vi.fn() } as unknown as ReturnType<
      typeof usePauseBatch
    >);
    mockedUseResume.mockReturnValue({ mutate: vi.fn() } as unknown as ReturnType<
      typeof useResumeBatch
    >);
    mockedUseBulkApprove.mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof useBulkApprove>);
  });

  it("shows a skeleton while the batch's first load is pending", () => {
    mockedUseBatch.mockReturnValue(batchResult({ isPending: true }));
    mockedUseBatchItems.mockReturnValue(itemsResult({ isPending: true }));
    renderPage();
    expect(screen.queryByText(/processed/)).not.toBeInTheDocument();
  });

  it("shows the progress banner with real status and Pause while processing", () => {
    mockedUseBatch.mockReturnValue(batchResult({ data: makeBatch() }));
    mockedUseBatchItems.mockReturnValue(
      itemsResult({ data: { items: [], total: 0, page: 1, pageSize: 10 } }),
    );
    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent("4 of 10 processed · Processing");
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
  });

  it("hides the progress banner once the batch is complete", () => {
    mockedUseBatch.mockReturnValue(
      batchResult({ data: makeBatch({ status: "complete", classified: 10 }) }),
    );
    mockedUseBatchItems.mockReturnValue(
      itemsResult({ data: { items: [], total: 0, page: 1, pageSize: 10 } }),
    );
    renderPage();

    expect(screen.queryByText(/processed/)).not.toBeInTheDocument();
  });

  it("derives the bulk-approve count and threshold, and opens the confirm modal", async () => {
    const user = userEvent.setup();
    mockedUseBatch.mockReturnValue(batchResult({ data: makeBatch() }));
    mockedUseBatchItems.mockReturnValue(
      itemsResult({
        data: {
          items: [
            makeClassification({ id: "a", confidence: 95, status: "needs_review" }),
            makeClassification({ id: "b", confidence: 60, status: "needs_review" }),
            makeClassification({ id: "c", confidence: 92, status: "approved" }),
          ],
          total: 3,
          page: 1,
          pageSize: 500,
        },
      }),
    );
    renderPage();

    const bulkButton = screen.getByRole("button", { name: "Approve 1 above 90%" });
    expect(bulkButton).toBeEnabled();
    await user.click(bulkButton);

    expect(screen.getByText("Approve 1 classifications?")).toBeInTheDocument();
    expect(
      screen.getByText(
        "This approves 1 classifications with confidence of 90% or higher. Each decision is logged.",
      ),
    ).toBeInTheDocument();
  });

  it("disables bulk-approve when no items are eligible", () => {
    mockedUseBatch.mockReturnValue(batchResult({ data: makeBatch() }));
    mockedUseBatchItems.mockReturnValue(
      itemsResult({
        data: { items: [makeClassification({ confidence: 50 })], total: 1, page: 1, pageSize: 500 },
      }),
    );
    renderPage();

    expect(screen.getByRole("button", { name: "Approve 0 above 90%" })).toBeDisabled();
  });

  it("counts failed rows as processed and shows only their count", () => {
    mockedUseBatch.mockReturnValue(batchResult({ data: makeBatch({ classified: 4, failed: 2 }) }));
    mockedUseBatchItems.mockReturnValue(
      itemsResult({ data: { items: [], total: 0, page: 1, pageSize: 10 } }),
    );
    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent("6 of 10 processed (2 failed)");
    expect(screen.getByText(/10 products/)).toHaveTextContent("2 failed");
  });

  it("keeps the failed count visible once the batch is complete, with no Pause or Resume", () => {
    mockedUseBatch.mockReturnValue(
      batchResult({ data: makeBatch({ status: "complete", classified: 8, failed: 2 }) }),
    );
    mockedUseBatchItems.mockReturnValue(
      itemsResult({ data: { items: [], total: 0, page: 1, pageSize: 10 } }),
    );
    renderPage();

    expect(screen.getByText(/10 products/)).toHaveTextContent("2 failed");
    expect(screen.queryByRole("button", { name: "Pause" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Resume" })).not.toBeInTheDocument();
  });

  it("only counts rows waiting for review as eligible for bulk approve", () => {
    mockedUseBatch.mockReturnValue(batchResult({ data: makeBatch() }));
    mockedUseBatchItems.mockReturnValue(
      itemsResult({
        data: {
          items: [
            makeClassification({ id: "a", confidence: 95, status: "needs_review" }),
            makeClassification({ id: "b", confidence: 96, status: "pending" }),
            makeClassification({ id: "c", confidence: 97, status: "rejected" }),
          ],
          total: 3,
          page: 1,
          pageSize: 500,
        },
      }),
    );
    renderPage();

    expect(screen.getByRole("button", { name: "Approve 1 above 90%" })).toBeEnabled();
  });

  it("disables bulk approve for an analyst and says why", () => {
    mockedUseCanReview.mockReturnValue(false);
    mockedUseBatch.mockReturnValue(batchResult({ data: makeBatch() }));
    mockedUseBatchItems.mockReturnValue(
      itemsResult({
        data: {
          items: [makeClassification({ confidence: 95, status: "needs_review" })],
          total: 1,
          page: 1,
          pageSize: 500,
        },
      }),
    );
    renderPage();

    expect(screen.getByRole("button", { name: "Approve 1 above 90%" })).toBeDisabled();
    expect(screen.getByText("Only reviewers and admins can approve in bulk.")).toBeInTheDocument();
  });

  it("reports approved and skipped counts after a bulk approve", async () => {
    const user = userEvent.setup();
    mockedUseBulkApprove.mockReturnValue({
      mutate: vi.fn((_threshold: number, options: { onSuccess: (r: unknown) => void }) =>
        options.onSuccess({ approved: 3, skipped: 2 }),
      ),
      isPending: false,
    } as unknown as ReturnType<typeof useBulkApprove>);
    mockedUseBatch.mockReturnValue(batchResult({ data: makeBatch() }));
    mockedUseBatchItems.mockReturnValue(
      itemsResult({
        data: {
          items: [makeClassification({ confidence: 95, status: "needs_review" })],
          total: 1,
          page: 1,
          pageSize: 500,
        },
      }),
    );
    renderPage();

    await user.click(screen.getByRole("button", { name: "Approve 1 above 90%" }));
    await user.click(screen.getByRole("button", { name: "Approve 1" }));

    expect(await screen.findByText("3 classifications approved, 2 skipped")).toBeInTheDocument();
  });

  describe("rows with no result yet", () => {
    const waiting = makeClassification({
      id: "wait",
      description: "Ceramic mug",
      suggestedCode: "",
      confidence: 0,
      status: "pending",
    });
    const done = makeClassification({
      id: "done",
      description: "Wool scarf",
      status: "needs_review",
    });

    function renderWith(status: Batch["status"]) {
      mockedUseBatch.mockReturnValue(batchResult({ data: makeBatch({ status }) }));
      mockedUseBatchItems.mockReturnValue(
        itemsResult({ data: { items: [waiting, done], total: 2, page: 1, pageSize: 10 } }),
      );
      renderPage();
    }

    function cellsOf(description: string) {
      const row = screen.getByText(description).closest("tr");
      if (!row) throw new Error("row not found");
      return within(row).getAllByRole("cell");
    }

    it.each(["processing", "throttled"] as const)(
      "shows skeletons instead of Pending while the batch is %s",
      (status) => {
        renderWith(status);

        const cells = cellsOf("Ceramic mug");
        expect(cells[1]?.querySelector('[aria-hidden="true"]')).not.toBeNull();
        expect(cells[2]?.querySelector('[aria-hidden="true"]')).not.toBeNull();
        expect(cells[3]?.querySelector('[aria-hidden="true"]')).not.toBeNull();
        expect(within(cells[1] as HTMLElement).queryByText("Pending")).not.toBeInTheDocument();
        expect(within(cells[3] as HTMLElement).queryByText("Pending")).not.toBeInTheDocument();
        expect(within(cells[2] as HTMLElement).queryByText("-")).not.toBeInTheDocument();
        expect(screen.getAllByText("Classifying")).toHaveLength(1);
      },
    );

    it.each(["paused", "complete"] as const)(
      "keeps the Pending look while the batch is %s",
      (status) => {
        renderWith(status);

        const cells = cellsOf("Ceramic mug");
        expect(within(cells[1] as HTMLElement).getByText("Pending")).toBeInTheDocument();
        expect(within(cells[2] as HTMLElement).getByText("-")).toBeInTheDocument();
        expect(within(cells[3] as HTMLElement).getByText("Pending")).toBeInTheDocument();
        expect(screen.queryByText("Classifying")).not.toBeInTheDocument();
      },
    );

    it("shows the normal code, confidence and badge for a row with a result while processing", () => {
      renderWith("processing");

      const cells = cellsOf("Wool scarf");
      expect(within(cells[1] as HTMLElement).getByText("6109.10")).toBeInTheDocument();
      expect(within(cells[2] as HTMLElement).getByText("95%")).toBeInTheDocument();
      expect(within(cells[3] as HTMLElement).getByText("Needs review")).toBeInTheDocument();
      expect(cells[2]?.querySelector('[aria-hidden="true"]')).toBeNull();
    });
  });

  it("shows dedicated not-found copy with a link to upload a new batch for a 404", () => {
    mockedUseBatch.mockReturnValue(
      batchResult({
        isError: true,
        error: new ApiError("Not found", { code: "not_found", status: 404 }),
      }),
    );
    mockedUseBatchItems.mockReturnValue(
      itemsResult({ data: { items: [], total: 0, page: 1, pageSize: 10 } }),
    );
    renderPage();

    expect(screen.getByText("We couldn't find this batch.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Upload a new batch" })).toBeInTheDocument();
  });

  it("shows the generic error state with Try again for a non-404 failure", () => {
    mockedUseBatch.mockReturnValue(
      batchResult({
        isError: true,
        error: new ApiError("Server error", { code: "server_error", status: 500 }),
      }),
    );
    mockedUseBatchItems.mockReturnValue(
      itemsResult({ data: { items: [], total: 0, page: 1, pageSize: 10 } }),
    );
    renderPage();

    expect(screen.getByText("We couldn't load this batch")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});
