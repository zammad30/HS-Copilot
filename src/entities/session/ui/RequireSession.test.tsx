import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { SessionContext } from "../model/sessionContext";
import type { Session } from "../model/session.schema";
import { RequireSession } from "./RequireSession";

const SESSION: Session = { userId: "u1", email: "a@b.test", workspaceId: "w1" };

function renderGuard(value: { session: Session | null; isRestoring?: boolean }) {
  return render(
    <SessionContext.Provider value={{ ...value, setSession: () => {} }}>
      <MemoryRouter initialEntries={["/app"]}>
        <Routes>
          <Route element={<RequireSession />}>
            <Route path="/app" element={<p>Inside the app</p>} />
          </Route>
          <Route path="/signin" element={<p>Sign-in page</p>} />
        </Routes>
      </MemoryRouter>
    </SessionContext.Provider>,
  );
}

describe("RequireSession", () => {
  it("renders the app for a signed-in user", () => {
    renderGuard({ session: SESSION });
    expect(screen.getByText("Inside the app")).toBeInTheDocument();
  });

  it("redirects a signed-out user to sign-in", () => {
    renderGuard({ session: null });
    expect(screen.getByText("Sign-in page")).toBeInTheDocument();
  });

  it("renders nothing, and does not redirect, while the session is being restored", () => {
    const { container } = renderGuard({ session: null, isRestoring: true });
    expect(container).toBeEmptyDOMElement();
  });
});
