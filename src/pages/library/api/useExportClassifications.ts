import { useMutation } from "@tanstack/react-query";
import { filenameFromContentDisposition, http } from "@/shared/api";
import type { ClassificationsListParams } from "@/entities/classification";

/** The filters the export accepts: the list's own, with no paging (docs/api-contract.md, Export). */
export type ExportFilters = Pick<
  ClassificationsListParams,
  "search" | "status" | "expiring" | "sort"
>;

export interface ExportedFile {
  blob: Blob;
  filename: string;
  /** True when the API cut the file at its 10,000 row limit (`X-Export-Truncated`). */
  isTruncated: boolean;
}

const FALLBACK_FILENAME = "hs-copilot-classifications.csv";

function buildExportQuery(filters: ExportFilters): string {
  const query = new URLSearchParams();
  if (filters.search) query.set("search", filters.search);
  if (filters.status?.length) query.set("status", filters.status.join(","));
  if (filters.expiring) query.set("expiring", "true");
  if (filters.sort) query.set("sort", filters.sort);
  const queryString = query.toString();
  return queryString ? `?${queryString}` : "";
}

// A write-less read, but a mutation: it runs on a click, is never cached, and has no query key.
export function useExportClassifications() {
  return useMutation({
    mutationFn: async (filters: ExportFilters): Promise<ExportedFile> => {
      const { blob, headers } = await http.getFile(
        `/export/classifications${buildExportQuery(filters)}`,
      );
      return {
        blob,
        filename:
          filenameFromContentDisposition(headers.get("Content-Disposition")) ?? FALLBACK_FILENAME,
        isTruncated: headers.get("X-Export-Truncated") === "true",
      };
    },
  });
}
