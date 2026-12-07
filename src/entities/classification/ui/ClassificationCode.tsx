import clsx from "clsx";
import type { Classification } from "../model/classification.schema";
import { effectiveCode } from "../lib/effectiveCode";
import { hasResult } from "../lib/hasResult";
import { CodeText } from "./CodeText";
import styles from "./ClassificationCode.module.scss";

export interface ClassificationCodeProps {
  classification: Pick<Classification, "suggestedCode" | "finalCode">;
  size?: "default" | "hero";
  className?: string;
}

/** The record's code, or a plain "Pending" label while the research has not produced one. */
export function ClassificationCode({
  classification,
  size = "default",
  className,
}: ClassificationCodeProps) {
  if (!hasResult(classification)) {
    return (
      <span className={clsx(styles.pending, size === "hero" && styles.hero, className)}>
        Pending
      </span>
    );
  }
  return (
    <CodeText size={size} className={className}>
      {effectiveCode(classification)}
    </CodeText>
  );
}
