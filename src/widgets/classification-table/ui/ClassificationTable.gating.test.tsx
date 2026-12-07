import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";
import { ToastProvider } from "@/shared/ui/Toast";
import { SessionContext } from "@/entities/session";
import type { Session } from "@/entities/session";
import type { Classification } from "@/entities/classification";
import { ClassificationTable } from "./ClassificationTable";

function makeClassification(overrides: Partial<Classification> = {}): Classification {
  return {
    id: "cls_1",
    workspaceId: "workspace_1",
    description: "Men's cotton T-shirt",
    attributes: {},
    jurisdiction: "US_HTS",
    suggestedCode: "6109.10",
    overridden: false,
    confidence: 92,
    status: "needs_review",
    candidates: [],
    evidence: [],
    auditTrail: [],
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    createdBy: "Sam Rivera",
    expiresAt: "2027-11-01T00:00:00.000Z",
    ...overrides,
  };
}

function renderTable(item: Classification, role?: Session["role"]) {
  const router = createMemoryRouter(
    [
      {
        path: "/app/library",
        Component: () => <ClassificationTable items={[item]} emptyState={<p>Nothing here.</p>} />,
      },
    ],
    { initialEntries: ["/app/library"] },
  );
  return render(
    <QueryClientProvider client={new QueryClient()}>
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

async function openMenu(item: Classification) {
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: `Actions for ${item.description}` }));
}

describe("ClassificationTable - pending records", () => {
  it("shows a Pending label in the code column and offers no Copy code", async () => {
    const item = makeClassification({ suggestedCode: "", status: "pending", confidence: 0 });
    renderTable(item);

    expect(screen.getAllByText("Pending").length).toBeGreaterThanOrEqual(2);
    await openMenu(item);
    expect(screen.getByRole("menuitem", { name: "Approve" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.queryByRole("menuitem", { name: "Copy code" })).not.toBeInTheDocument();
  });
});

describe("ClassificationTable - pending confidence", () => {
  it("shows a dash instead of a 0% meter while there is no result", () => {
    renderTable(makeClassification({ suggestedCode: "", status: "pending", confidence: 0 }));
    expect(screen.queryByRole("meter")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("0% confidence")).not.toBeInTheDocument();
  });

  it("still shows the meter for a record with a result", () => {
    renderTable(makeClassification());
    expect(screen.getByLabelText("92% confidence")).toBeInTheDocument();
  });
});

describe("ClassificationTable - analyst role", () => {
  it("disables Approve and Delete with a reason, but keeps Open and Copy code", async () => {
    const item = makeClassification();
    renderTable(item, "analyst");
    await openMenu(item);

    const approve = screen.getByRole("menuitem", { name: "Approve" });
    const remove = screen.getByRole("menuitem", { name: "Delete" });
    expect(approve).toHaveAttribute("aria-disabled", "true");
    expect(remove).toHaveAttribute("aria-disabled", "true");
    expect(approve).toHaveAttribute("title", "Only reviewers and admins can do this");
    expect(screen.getByRole("menuitem", { name: "Open" })).not.toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.getByRole("menuitem", { name: "Copy code" })).toBeInTheDocument();
  });

  it("leaves Approve and Delete enabled for a reviewer", async () => {
    const item = makeClassification();
    renderTable(item, "reviewer");
    await openMenu(item);

    expect(screen.getByRole("menuitem", { name: "Approve" })).not.toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.getByRole("menuitem", { name: "Delete" })).not.toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });
});
