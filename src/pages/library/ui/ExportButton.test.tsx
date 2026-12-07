import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http as mswHttp } from "msw";
import { env } from "@/shared/config";
import { ToastProvider } from "@/shared/ui/Toast";
import { SessionContext } from "@/entities/session";
import type { Session } from "@/entities/session";
import { server } from "../../../../tests/mswServer";
import { ExportButton } from "./ExportButton";
import type { ExportButtonProps } from "./ExportButton";

const EXPORT_URL = `${env.apiBaseUrl}/export/classifications`;
const CSV = "id,description\r\ncls_1,Blue widget\r\n";

function csvResponse(headers: Record<string, string> = {}) {
  return new HttpResponse(CSV, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="hs-copilot-classifications-2026-12-07.csv"',
      ...headers,
    },
  });
}

function renderButton(
  filters: ExportButtonProps["filters"] = {},
  role: Session["role"] = "analyst",
) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <SessionContext.Provider
        value={{
          session: { userId: "u", email: "a@b.co", workspaceId: "w", role },
          setSession: () => {},
        }}
      >
        <ToastProvider>
          <ExportButton filters={filters} />
        </ToastProvider>
      </SessionContext.Provider>
    </QueryClientProvider>,
  );
}

describe("ExportButton", () => {
  let createObjectURL: ReturnType<typeof vi.fn>;
  let revokeObjectURL: ReturnType<typeof vi.fn>;
  let clickSpy: ReturnType<typeof vi.spyOn>;
  let downloadName: string | undefined;

  beforeEach(() => {
    downloadName = undefined;
    createObjectURL = vi.fn(() => "blob:export");
    revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloadName = this.download;
    });
  });

  afterEach(() => {
    clickSpy.mockRestore();
  });

  it("sends the current filters without paging, then saves the file under the server's name", async () => {
    const user = userEvent.setup();
    let requested = new URL("http://localhost/");
    server.use(
      mswHttp.get(EXPORT_URL, ({ request }) => {
        requested = new URL(request.url);
        return csvResponse();
      }),
    );
    renderButton({
      search: "widget",
      status: ["needs_review", "pending"],
      expiring: true,
      sort: "-updatedAt",
    });

    await user.click(screen.getByRole("button", { name: "Export CSV" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Export downloaded");
    expect(requested.searchParams.get("search")).toBe("widget");
    expect(requested.searchParams.get("status")).toBe("needs_review,pending");
    expect(requested.searchParams.get("expiring")).toBe("true");
    expect(requested.searchParams.get("sort")).toBe("-updatedAt");
    expect(requested.searchParams.has("page")).toBe(false);
    expect(requested.searchParams.has("pageSize")).toBe(false);
    expect(downloadName).toBe("hs-copilot-classifications-2026-12-07.csv");
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blob = createObjectURL.mock.calls[0]?.[0] as Blob;
    expect(await blob.text()).toBe(CSV);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:export");
  });

  it("sends no filter parameters when none are applied", async () => {
    const user = userEvent.setup();
    let search = "?";
    server.use(
      mswHttp.get(EXPORT_URL, ({ request }) => {
        search = new URL(request.url).search;
        return csvResponse();
      }),
    );
    renderButton();

    await user.click(screen.getByRole("button", { name: "Export CSV" }));

    await screen.findByRole("status");
    expect(search).toBe("");
  });

  it("uses a fallback file name when the response has no Content-Disposition", async () => {
    const user = userEvent.setup();
    server.use(
      mswHttp.get(
        EXPORT_URL,
        () => new HttpResponse(CSV, { headers: { "Content-Type": "text/csv" } }),
      ),
    );
    renderButton();

    await user.click(screen.getByRole("button", { name: "Export CSV" }));

    await screen.findByRole("status");
    expect(downloadName).toBe("hs-copilot-classifications.csv");
  });

  it("shows a toast when the API truncated the export", async () => {
    const user = userEvent.setup();
    server.use(mswHttp.get(EXPORT_URL, () => csvResponse({ "X-Export-Truncated": "true" })));
    renderButton();

    await user.click(screen.getByRole("button", { name: "Export CSV" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Exported the newest 10,000 records. Narrow the filters to export the rest.",
    );
    expect(createObjectURL).toHaveBeenCalledTimes(1);
  });

  it("is available to an analyst, a reviewer and an admin", async () => {
    for (const role of ["analyst", "reviewer", "admin"] as const) {
      const { unmount } = renderButton({}, role);
      expect(screen.getByRole("button", { name: "Export CSV" })).toBeEnabled();
      unmount();
    }
  });

  it("explains a failed export and saves nothing", async () => {
    const user = userEvent.setup();
    server.use(
      mswHttp.get(EXPORT_URL, () =>
        HttpResponse.json({ error: { code: "internal_error", message: "Boom" } }, { status: 500 }),
      ),
    );
    renderButton();

    await user.click(screen.getByRole("button", { name: "Export CSV" }));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "We couldn't export the library. Try again.",
    );
    expect(createObjectURL).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole("button", { name: "Export CSV" })).toBeEnabled());
  });

  it("disables the button while the file is being prepared", async () => {
    const user = userEvent.setup();
    server.use(
      mswHttp.get(EXPORT_URL, async () => {
        await new Promise((resolve) => setTimeout(resolve, 300));
        return csvResponse();
      }),
    );
    renderButton();

    await user.click(screen.getByRole("button", { name: "Export CSV" }));

    expect(screen.getByRole("button", { name: "Export CSV" })).toBeDisabled();
    await screen.findByRole("status");
  });
});
