import { describe, expect, it } from "vitest";
import { buildInviteLink } from "./inviteLink";

describe("buildInviteLink", () => {
  it("builds an accept-invite link with the token encoded", () => {
    expect(buildInviteLink("a+b/c=d e", "https://app.test")).toBe(
      "https://app.test/accept-invite?token=a%2Bb%2Fc%3Dd%20e",
    );
  });

  it("round-trips through URLSearchParams to the exact token", () => {
    const token = "a+b/c=d e&f";
    const url = new URL(buildInviteLink(token, "https://app.test"));
    expect(url.searchParams.get("token")).toBe(token);
  });
});
