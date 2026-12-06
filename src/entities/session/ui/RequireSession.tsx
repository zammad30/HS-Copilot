import { Navigate, Outlet } from "react-router";
import { routes } from "@/shared/config";
import { useIsRestoringSession } from "../model/useIsRestoringSession";
import { useSession } from "../model/useSession";

export function RequireSession() {
  const session = useSession();
  const isRestoring = useIsRestoringSession();

  // A reload is still asking the API whether the cookie holds a session. Rendering nothing
  // (no spinner, per design.md) avoids bouncing a signed-in user through the sign-in page.
  if (isRestoring) return null;

  if (!session) {
    return <Navigate to={routes.signIn} replace />;
  }

  return <Outlet />;
}
