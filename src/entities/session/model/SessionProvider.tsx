import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { http, parseResponse, setUnauthenticatedHandler } from "@/shared/api";
import { env } from "@/shared/config";
import { meSchema, sessionFromMe } from "./me.schema";
import { pendingDescriptionDraft } from "./pendingDescriptionDraft";
import { MOCK_SESSION, SessionContext } from "./sessionContext";
import type { Session } from "./session.schema";

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  // The session lives in memory only. In real mode the HttpOnly cookie is the source of truth
  // and GET /me restores it after a reload; nothing readable is ever written to storage.
  const [session, setSession] = useState<Session | null>(() =>
    env.useMocks ? MOCK_SESSION : null,
  );
  const [isRestoring, setIsRestoring] = useState(() => !env.useMocks);

  useEffect(() => {
    if (env.useMocks) return;
    const controller = new AbortController();

    http
      .get("/me", { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        setSession(sessionFromMe(parseResponse(meSchema, data)));
      })
      .catch(() => {
        // 401 means "not signed in"; any other failure also lands on the sign-in page, which
        // reports an unreachable server itself.
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsRestoring(false);
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    // 401 `unauthenticated` anywhere: the session ended server-side, so drop it locally and
    // let RequireSession send the user to sign-in.
    setUnauthenticatedHandler(() => {
      setSession(null);
      pendingDescriptionDraft.clear();
      void queryClient.cancelQueries().then(() => queryClient.clear());
    });
    return () => setUnauthenticatedHandler(() => {});
  }, [queryClient]);

  const value = useMemo(() => ({ session, setSession, isRestoring }), [session, isRestoring]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
