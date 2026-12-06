import { useEffect, useRef } from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import type { AgentRunError } from "../model/agentRun.schema";
import styles from "./RunFailure.module.scss";

export interface RunFailureProps {
  error?: AgentRunError;
  isRetrying: boolean;
  retryFailed: boolean;
  onRetry: () => void;
}

export function RunFailure({ error, isRetrying, retryFailed, onRetry }: RunFailureProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div className={styles.block} role="alert">
      <h3 ref={headingRef} tabIndex={-1} className={styles.heading}>
        <AlertCircle size={16} aria-hidden="true" />
        The research stopped
      </h3>
      <p className={styles.text}>
        {error?.message ?? "Something went wrong while researching this product."} Trying again does
        not use another classification from your plan.
      </p>
      {retryFailed && <p className={styles.retryError}>We couldn&rsquo;t retry. Try again.</p>}
      <Button variant="secondary" isLoading={isRetrying} disabled={isRetrying} onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
