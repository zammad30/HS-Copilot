import type { Classification } from "../model/classification.schema";

/** False while the research run has not produced a code yet (the API sends an empty `suggestedCode`). */
export function hasResult(classification: Pick<Classification, "suggestedCode">): boolean {
  return classification.suggestedCode !== "";
}
