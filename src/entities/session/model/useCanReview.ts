import { canReview } from "../lib/canReview";
import { useSession } from "./useSession";

export function useCanReview(): boolean {
  return canReview(useSession()?.role);
}
