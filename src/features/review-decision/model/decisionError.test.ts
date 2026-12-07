import { describe, expect, it } from "vitest";
import { ApiError } from "@/shared/api";
import { decisionErrorMessage } from "./decisionError";

const api = (code: string, status: number) => new ApiError("x", { code, status });

describe("decisionErrorMessage", () => {
  it("explains a role refusal", () => {
    expect(decisionErrorMessage(api("forbidden", 403))).toBe(
      "Only reviewers and admins can make decisions.",
    );
  });

  it("explains a decision on a run that is still working", () => {
    expect(decisionErrorMessage(api("invalid_state", 409))).toContain("Research is still running");
  });

  it("explains a second undo", () => {
    expect(decisionErrorMessage(api("nothing_to_undo", 409))).toBe("There is no decision to undo.");
  });

  it("falls back to the generic line for anything else", () => {
    expect(decisionErrorMessage(api("internal_error", 500))).toBe(
      "We couldn't save your decision. Try again.",
    );
    expect(decisionErrorMessage(new Error("boom"))).toBe(
      "We couldn't save your decision. Try again.",
    );
  });
});
