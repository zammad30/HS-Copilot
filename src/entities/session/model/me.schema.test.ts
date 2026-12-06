import { describe, expect, it } from "vitest";
import { meSchema, sessionFromMe } from "./me.schema";

const ME = {
  userId: "u1",
  email: "sam@hs-copilot.test",
  name: "Sam Rivera",
  workspaces: [{ id: "w1", name: "Sam's workspace", role: "reviewer" }],
};

describe("sessionFromMe", () => {
  it("maps /me to a session using the first workspace", () => {
    expect(sessionFromMe(meSchema.parse(ME))).toEqual({
      userId: "u1",
      email: "sam@hs-copilot.test",
      name: "Sam Rivera",
      workspaceId: "w1",
      workspaceName: "Sam's workspace",
      role: "reviewer",
    });
  });

  it("returns null when the account has no workspace", () => {
    expect(sessionFromMe(meSchema.parse({ ...ME, workspaces: [] }))).toBeNull();
  });

  it("rejects an unknown role", () => {
    expect(
      meSchema.safeParse({ ...ME, workspaces: [{ id: "w", name: "n", role: "owner" }] }).success,
    ).toBe(false);
  });
});
