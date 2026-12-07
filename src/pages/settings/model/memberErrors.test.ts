import { describe, expect, it } from "vitest";
import { ApiError } from "@/shared/api";
import { memberErrorMessage } from "./memberErrors";

const api = (code: string, status: number) => new ApiError("x", { code, status });

describe("memberErrorMessage", () => {
  it("explains cannot_modify_self", () => {
    expect(memberErrorMessage(api("cannot_modify_self", 409), "fallback")).toBe(
      "You can't change or remove your own account.",
    );
  });

  it("explains last_admin", () => {
    expect(memberErrorMessage(api("last_admin", 409), "fallback")).toBe(
      "You can't remove or demote the last admin.",
    );
  });

  it("explains a role refusal", () => {
    expect(memberErrorMessage(api("forbidden", 403), "fallback")).toBe(
      "Only admins can manage members.",
    );
  });

  it("keeps the caller's line for anything else", () => {
    expect(memberErrorMessage(api("internal_error", 500), "fallback")).toBe("fallback");
    expect(memberErrorMessage(new Error("x"), "fallback")).toBe("fallback");
  });
});
