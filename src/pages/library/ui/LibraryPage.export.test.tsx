import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";
import { HttpResponse, http as mswHttp } from "msw";
import { env } from "@/shared/config";
import { ToastProvider } from "@/shared/ui/Toast";
import { server } from "../../../../tests/mswServer";
import { LibraryPage } from "./LibraryPage";

function renderPage(initialEntry: string) {
  const router = createMemoryRouter([{ path: "/app/library", Component: LibraryPage }], {
    initialEntries: [initialEntry],
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe("LibraryPage - export", () => {
  beforeEach(() => {
    Object.assign(URL, { createObjectURL: vi.fn(() => "blob:export"), revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  });

  it("puts an Export CSV button in the toolbar", async () => {
    renderPage("/app/library");
    expect(await screen.findByRole("button", { name: "Export CSV" })).toBeInTheDocument();
  });

  it("exports with the filters in the URL, and without paging", async () => {
    const user = userEvent.setup();
    let requested = new URL("http://localhost/");
    server.use(
      mswHttp.get(`${env.apiBaseUrl}/export/classifications`, ({ request }) => {
        requested = new URL(request.url);
        return new HttpResponse("id\r\n", {
          headers: { "Content-Disposition": 'attachment; filename="out.csv"' },
        });
      }),
    );
    renderPage("/app/library?q=widget&status=needs_review,pending&expiring=true&page=2");

    await user.click(await screen.findByRole("button", { name: "Export CSV" }));

    expect(await screen.findByText("Export downloaded")).toBeInTheDocument();
    expect(requested.searchParams.get("search")).toBe("widget");
    expect(requested.searchParams.get("status")).toBe("needs_review,pending");
    expect(requested.searchParams.get("expiring")).toBe("true");
    expect(requested.searchParams.get("sort")).toBe("-updatedAt");
    expect(requested.searchParams.has("page")).toBe(false);
  });
});
