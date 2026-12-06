import { useEffect } from "react";
import { http } from "./http";
import { env } from "@/shared/config";

let hasPinged = false;

/**
 * Sends one silent GET /health when a public page loads so a sleeping backend starts waking
 * before the visitor reaches a form. Real mode only: mock mode has nothing to wake. No UI and
 * no error is ever shown; a failed ping is simply ignored. Once per page load.
 */
export function useWakeBackend(): void {
  useEffect(() => {
    if (env.useMocks || hasPinged) return;
    hasPinged = true;
    void http.get("/health").catch(() => {});
  }, []);
}
