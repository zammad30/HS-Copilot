import type { Session } from "../model/session.schema";

/**
 * Decisions, deletes and bulk approve belong to reviewers and admins (docs/api-contract.md, Roles).
 * This only gates the UI; the server still enforces it. A session with no role (mock mode) is not
 * restricted.
 */
export function canReview(role: Session["role"]): boolean {
  return role !== "analyst";
}
