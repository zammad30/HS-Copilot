import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { http, parseResponse } from "@/shared/api";
import { batchSchema, batchKeys } from "@/entities/batch";
import { classificationKeys } from "@/entities/classification";

// Page-local (architecture rule 7): only this page controls a batch's run.
export function usePauseBatch(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const data = await http.post(`/batches/${id}/pause`);
      return parseResponse(batchSchema, data);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(batchKeys.detail(id), updated);
    },
  });
}

export function useResumeBatch(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const data = await http.post(`/batches/${id}/resume`);
      return parseResponse(batchSchema, data);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(batchKeys.detail(id), updated);
    },
  });
}

const bulkApproveResultSchema = z.object({ approved: z.number(), skipped: z.number() });
export type BulkApproveResult = z.infer<typeof bulkApproveResultSchema>;

export function useBulkApprove(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (minConfidence: number) => {
      const data = await http.post(`/batches/${id}/bulk-approve`, { minConfidence });
      return parseResponse(bulkApproveResultSchema, data);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: batchKeys.detail(id) });
      void queryClient.invalidateQueries({ queryKey: classificationKeys.all });
    },
  });
}
