import { describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";
import { HttpResponse, http as mswHttp } from "msw";
import { env } from "@/shared/config";
import { server } from "../../../../tests/mswServer";
import { BatchUploadPage } from "./BatchUploadPage";

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(
    [
      { path: "/app/batches/new", Component: BatchUploadPage },
      { path: "/app/batches/:id", Component: () => <p>Review page</p> },
    ],
    { initialEntries: ["/app/batches/new"] },
  );
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

async function chooseFile(user: ReturnType<typeof userEvent.setup>, content: string) {
  const input = screen.getByLabelText(/drop a csv here|choose a file/i, { selector: "input" });
  await user.upload(input, new File([content], "products.csv", { type: "text/csv" }));
  await waitFor(() => expect(screen.getByText("1 of 1 required")).toBeInTheDocument());
}

const BATCHES = `${env.apiBaseUrl}/batches`;

describe("BatchUploadPage - what is sent", () => {
  it("uploads a cleaned file without the empty-description rows, and no sku column is required", async () => {
    const user = userEvent.setup();
    let uploaded = "";
    let mappingSent = "";
    server.use(
      mswHttp.post(BATCHES, async ({ request }) => {
        const form = await request.formData();
        uploaded = await (form.get("file") as File).text();
        mappingSent = String(form.get("mapping"));
        return HttpResponse.json(
          {
            id: "batch_x",
            filename: "products.csv",
            total: 1,
            classified: 0,
            failed: 0,
            status: "processing",
            jurisdiction: "US_HTS",
            startedAt: "2026-11-19T13:00:00.000Z",
          },
          { status: 201 },
        );
      }),
    );
    renderPage();

    await chooseFile(user, "description,other\nBlue widget,a\n,b\nRed widget,c\n");
    await user.click(screen.getByRole("button", { name: "Start batch classification" }));

    expect(await screen.findByText("Review page")).toBeInTheDocument();
    expect(uploaded).toBe("description,other\r\nBlue widget,a\r\nRed widget,c\r\n");
    expect(JSON.parse(mappingSent)).toEqual({ description: "description" });
  });

  it("drops a byte order mark so the first header still matches", async () => {
    const user = userEvent.setup();
    let uploaded = "";
    server.use(
      mswHttp.post(BATCHES, async ({ request }) => {
        uploaded = await ((await request.formData()).get("file") as File).text();
        return HttpResponse.json(
          { error: { code: "internal_error", message: "x" } },
          { status: 500 },
        );
      }),
    );
    renderPage();

    await chooseFile(user, "﻿description\nBlue widget\n");
    await user.click(screen.getByRole("button", { name: "Start batch classification" }));

    await screen.findByText("We couldn't start the batch. Try again.");
    expect(uploaded.startsWith("description")).toBe(true);
  });
});

describe("BatchUploadPage - refused uploads", () => {
  it("lists the rows the API rejected with invalid_csv", async () => {
    const user = userEvent.setup();
    server.use(
      mswHttp.post(BATCHES, () =>
        HttpResponse.json(
          {
            error: {
              code: "invalid_csv",
              message: "Invalid CSV",
              details: {
                issues: [
                  { row: 7, message: "Description is empty" },
                  { row: 12, message: "Row has a different number of fields than the header" },
                ],
              },
            },
          },
          { status: 422 },
        ),
      ),
    );
    renderPage();

    await chooseFile(user, "description\nBlue widget\n");
    await user.click(screen.getByRole("button", { name: "Start batch classification" }));

    expect(await screen.findByText("Row 7: Description is empty")).toBeInTheDocument();
    expect(
      screen.getByText("Row 12: Row has a different number of fields than the header"),
    ).toBeInTheDocument();
  });

  it.each([
    [413, "payload_too_large", "This file is larger than 5 MB."],
    [415, "unsupported_media_type", "Choose a CSV file."],
  ])("explains a %i refusal", async (status, code, message) => {
    const user = userEvent.setup();
    server.use(
      mswHttp.post(BATCHES, () => HttpResponse.json({ error: { code, message: "x" } }, { status })),
    );
    renderPage();

    await chooseFile(user, "description\nBlue widget\n");
    await user.click(screen.getByRole("button", { name: "Start batch classification" }));

    expect(await screen.findByText(message)).toBeInTheDocument();
  });
});
