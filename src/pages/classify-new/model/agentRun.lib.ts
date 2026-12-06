import type { AgentRun } from "./agentRun.schema";

export function isRunComplete(run: AgentRun): boolean {
  return run.steps.every((step) => step.state === "done");
}

export function needsAnswer(run: AgentRun): boolean {
  return run.question !== undefined;
}

/** A failed run has a failed step (and an `error`); it stays failed until the user retries. */
export function isRunFailed(run: AgentRun): boolean {
  return run.steps.some((step) => step.state === "failed");
}
