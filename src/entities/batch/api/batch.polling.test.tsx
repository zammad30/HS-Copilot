import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { HttpResponse, http as mswHttp } from "msw";
import { env } from "@/shared/config";
import { server } from "../../../../tests/mswServer";
import type { Batch } from "../model/batch.schema";
import { useBatch, useBatchItems } from "./batch.query";

const BATCH_URL = `${env.apiBaseUrl}/batches/batch_x`;
const ITEMS_URL = `${env.apiBaseUrl}/batches/batch_x/items`;

function batch(overrides: Partial<Batch>): Batch {
  return {
    id: "batch_x",
    filename: "products.csv",
    total: 2,
    classified: 0,
    failed: 0,
    status: "processing",
    jurisdiction: "US_HTS",
    startedAt: "2026-12-22T10:00:00.000Z",
    ...overrides,
  };
}

function row(id: string, hasResult: boolean) {
  return {
    id,
    workspaceId: "workspace_1",
    description: `Product ${id}`,
    attributes: {},
    jurisdiction: "US_HTS",
    suggestedCode: hasResult ? "8518.30.0000" : "",
    overridden: false,
    confidence: hasResult ? 92 : 0,
    status: hasResult ? "needs_review" : "pending",
    candidates: [],
    evidence: [],
    auditTrail: [],
    createdAt: "2026-12-22T10:00:00.000Z",
    updatedAt: "2026-12-22T10:00:00.000Z",
    createdBy: "Sam Rivera",
    expiresAt: "2027-12-22T10:00:00.000Z",
  };
}

function itemsBody(hasResult: boolean) {
  return {
    items: [row("cls_a", hasResult), row("cls_b", hasResult)],
    total: 2,
    page: 1,
    pageSize: 20,
  };
}

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient();
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function useBatchWithItems() {
  const batchQuery = useBatch("batch_x");
  const itemsQuery = useBatchItems("batch_x", { page: 1, pageSize: 20 });
  // Read in render, as the page does: react-query only re-renders for the fields a component reads.
  const isError = batchQuery.isError;
  return { batchQuery, itemsQuery, isError };
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("batch polling", () => {
  it("shows the new codes and statuses without a reload, then stops polling", async () => {
    let batchCalls = 0;
    server.use(
      mswHttp.get(BATCH_URL, () => {
        batchCalls += 1;
        return HttpResponse.json(
          batchCalls === 1
            ? batch({ classified: 0, status: "processing" })
            : batch({ classified: 2, status: "complete" }),
        );
      }),
      // The rows are written together with the counters, so they have a result once the second
      // batch response has been served.
      mswHttp.get(ITEMS_URL, () => HttpResponse.json(itemsBody(batchCalls >= 2))),
    );

    const { result } = renderHook(useBatchWithItems, { wrapper });
    await waitFor(() => expect(result.current.itemsQuery.data?.items[0].status).toBe("pending"));
    expect(result.current.batchQuery.data?.status).toBe("processing");

    await advance(1600);

    await waitFor(() => expect(result.current.batchQuery.data?.status).toBe("complete"));
    await waitFor(() =>
      expect(result.current.itemsQuery.data?.items.map((item) => item.suggestedCode)).toEqual([
        "8518.30.0000",
        "8518.30.0000",
      ]),
    );
    expect(result.current.itemsQuery.data?.items[0].status).toBe("needs_review");

    const callsWhenComplete = batchCalls;
    await advance(10_000);
    expect(batchCalls).toBe(callsWhenComplete);
  });

  it("does not poll while the batch is paused", async () => {
    let batchCalls = 0;
    server.use(
      mswHttp.get(BATCH_URL, () => {
        batchCalls += 1;
        return HttpResponse.json(batch({ classified: 1, status: "paused" }));
      }),
      mswHttp.get(ITEMS_URL, () => HttpResponse.json(itemsBody(false))),
    );

    const { result } = renderHook(useBatchWithItems, { wrapper });
    await waitFor(() => expect(result.current.batchQuery.data?.status).toBe("paused"));

    await advance(10_000);
    expect(batchCalls).toBe(1);
  });

  it("does not poll a batch that is already complete", async () => {
    let batchCalls = 0;
    server.use(
      mswHttp.get(BATCH_URL, () => {
        batchCalls += 1;
        return HttpResponse.json(batch({ classified: 2, status: "complete" }));
      }),
      mswHttp.get(ITEMS_URL, () => HttpResponse.json(itemsBody(true))),
    );

    const { result } = renderHook(useBatchWithItems, { wrapper });
    await waitFor(() => expect(result.current.batchQuery.data?.status).toBe("complete"));

    await advance(10_000);
    expect(batchCalls).toBe(1);
  });

  it("stops polling after an error", async () => {
    let batchCalls = 0;
    server.use(
      mswHttp.get(BATCH_URL, () => {
        batchCalls += 1;
        return batchCalls === 1
          ? HttpResponse.json(batch({ status: "processing" }))
          : HttpResponse.json({ error: { code: "internal_error", message: "x" } }, { status: 500 });
      }),
      mswHttp.get(ITEMS_URL, () => HttpResponse.json(itemsBody(false))),
    );

    const { result } = renderHook(useBatchWithItems, { wrapper });
    await waitFor(() => expect(result.current.batchQuery.data?.status).toBe("processing"));

    await advance(1600);
    await waitFor(() => expect(result.current.isError).toBe(true));
    const callsAtError = batchCalls;

    await advance(10_000);
    expect(batchCalls).toBe(callsAtError);
  });

  it("keeps asking for the rows only when a counter or the status changes", async () => {
    let batchCalls = 0;
    let itemCalls = 0;
    server.use(
      mswHttp.get(BATCH_URL, () => {
        batchCalls += 1;
        // A row that never gets a result: the counters stay the same on every poll.
        return HttpResponse.json(batch({ classified: 1, status: "processing" }));
      }),
      mswHttp.get(ITEMS_URL, () => {
        itemCalls += 1;
        return HttpResponse.json(itemsBody(false));
      }),
    );

    const { result } = renderHook(useBatchWithItems, { wrapper });
    await waitFor(() => expect(result.current.itemsQuery.isSuccess).toBe(true));
    await advance(6000);

    expect(batchCalls).toBeGreaterThan(2);
    expect(itemCalls).toBeLessThanOrEqual(2);
  });
});
