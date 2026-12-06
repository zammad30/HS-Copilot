import { useMutation, useQueryClient } from "@tanstack/react-query";
import { http, parseResponse } from "@/shared/api";
import { agentRunSchema } from "../model/agentRun.schema";
import { agentRunKeys } from "./agentRuns.keys";

// Page-local (architecture rule 7): only this page retries a failed run. A retry uses no quota.
export function useRetryAgentRun(runId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const data = await http.post(`/agent-runs/${runId}/retry`);
      return parseResponse(agentRunSchema, data);
    },
    onSuccess: (run) => {
      queryClient.setQueryData(agentRunKeys.detail(runId), run);
      // Polling stopped when the run failed; a fresh read makes sure it picks up again.
      void queryClient.invalidateQueries({ queryKey: agentRunKeys.detail(runId) });
    },
  });
}
