import { describe, expect, it } from "vitest";
import { canReview } from "./canReview";

describe("canReview", () => {
  it("lets reviewers and admins decide", () => {
    expect(canReview("reviewer")).toBe(true);
    expect(canReview("admin")).toBe(true);
  });

  it("keeps analysts read-only", () => {
    expect(canReview("analyst")).toBe(false);
  });

  it("does not restrict a session with no role", () => {
    expect(canReview(undefined)).toBe(true);
  });
});
