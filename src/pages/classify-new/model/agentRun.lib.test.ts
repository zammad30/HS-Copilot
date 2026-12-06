import { describe, expect, it } from "vitest";
import { agentRunSchema } from "./agentRun.schema";
import { isRunComplete, isRunFailed } from "./agentRun.lib";

const FAILED_RUN = {
  id: "run_1",
  classificationId: "cls_1",
  steps: [
    { id: "extract", title: "Extract product attributes", detail: "Done", state: "done" },
    { id: "search", title: "Search tariff headings", detail: "The search failed", state: "failed" },
    { id: "notes", title: "Apply heading notes", detail: "Waiting", state: "waiting" },
    { id: "rank", title: "Rank candidates", detail: "Waiting", state: "waiting" },
  ],
  error: { code: "ai_service_unavailable", message: "The AI service is not available." },
};

describe("agent run failure", () => {
  it("parses a failed step and the error object", () => {
    const run = agentRunSchema.parse(FAILED_RUN);
    expect(run.error?.code).toBe("ai_service_unavailable");
    expect(isRunFailed(run)).toBe(true);
    expect(isRunComplete(run)).toBe(false);
  });

  it("rejects an unknown error code", () => {
    expect(
      agentRunSchema.safeParse({ ...FAILED_RUN, error: { code: "boom", message: "x" } }).success,
    ).toBe(false);
  });

  it("does not call a healthy run failed", () => {
    const run = agentRunSchema.parse({
      ...FAILED_RUN,
      error: undefined,
      steps: FAILED_RUN.steps.map((step) => ({ ...step, state: "active" })),
    });
    expect(isRunFailed(run)).toBe(false);
  });
});
