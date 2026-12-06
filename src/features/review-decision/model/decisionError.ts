import { ApiError } from "@/shared/api";

const FALLBACK = "We couldn't save your decision. Try again.";

/** Plain-language text for a failed decision: role refusal, run still working, nothing to undo, else the generic line. */
export function decisionErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "forbidden") return "Only reviewers and admins can make decisions.";
    if (error.code === "invalid_state") {
      return "Research is still running for this classification. Try again when it finishes.";
    }
    if (error.code === "nothing_to_undo") return "There is no decision to undo.";
  }
  return FALLBACK;
}
