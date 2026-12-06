import { useContext } from "react";
import { SessionContext } from "./sessionContext";

export function useIsRestoringSession(): boolean {
  return useContext(SessionContext).isRestoring === true;
}
