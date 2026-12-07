import { Download } from "lucide-react";
import { Button } from "@/shared/ui/Button";
import { useToast } from "@/shared/ui/Toast";
import { useExportClassifications } from "../api/useExportClassifications";
import type { ExportFilters } from "../api/useExportClassifications";
import { saveFile } from "../lib/saveFile";

export interface ExportButtonProps {
  /** The filters currently applied to the list, so the file matches what is on screen. */
  filters: ExportFilters;
  className?: string;
}

export function ExportButton({ filters, className }: ExportButtonProps) {
  const { show } = useToast();
  const exportMutation = useExportClassifications();

  function handleExport() {
    exportMutation.mutate(filters, {
      onSuccess: ({ blob, filename, isTruncated }) => {
        saveFile(blob, filename);
        show(
          isTruncated
            ? "Exported the newest 10,000 records. Narrow the filters to export the rest."
            : "Export downloaded",
          { tone: isTruncated ? "info" : "success" },
        );
      },
      onError: () => show("We couldn't export the library. Try again."),
    });
  }

  return (
    <Button
      variant="secondary"
      icon={<Download aria-hidden="true" size={16} />}
      onClick={handleExport}
      isLoading={exportMutation.isPending}
      disabled={exportMutation.isPending}
      className={className}
    >
      Export CSV
    </Button>
  );
}
