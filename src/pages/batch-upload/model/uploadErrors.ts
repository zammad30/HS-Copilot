import { z } from "zod";
import { ApiError } from "@/shared/api";

const invalidCsvDetailsSchema = z.object({
  issues: z.array(z.object({ row: z.number(), message: z.string() })),
});

export interface UploadFailure {
  message: string;
  /** One line per problem the API found, as "Row 7: Description is empty". */
  issues: string[];
}

const GENERIC = "We couldn't start the batch. Try again.";

/** What to show for a refused upload: the API's per-row problems, or a plain line for the common refusals. */
export function describeUploadError(error: unknown): UploadFailure {
  if (!(error instanceof ApiError)) return { message: GENERIC, issues: [] };

  if (error.code === "invalid_csv") {
    const parsed = invalidCsvDetailsSchema.safeParse(error.details);
    const issues = parsed.success
      ? parsed.data.issues.map((issue) => `Row ${issue.row}: ${issue.message}`)
      : [];
    return { message: "This file can't be used. Fix these problems and upload it again.", issues };
  }
  if (error.code === "payload_too_large") {
    return { message: "This file is larger than 5 MB.", issues: [] };
  }
  if (error.code === "unsupported_media_type") {
    return { message: "Choose a CSV file.", issues: [] };
  }
  if (error.code === "validation_error") {
    return { message: "Check the column mapping and destination, then try again.", issues: [] };
  }
  return { message: GENERIC, issues: [] };
}
