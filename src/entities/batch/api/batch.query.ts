import { useEffect } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { http, parseResponse } from "@/shared/api";
import { classificationListResponseSchema } from "@/entities/classification/@x/batch";
import type { ClassificationsListParams } from "@/entities/classification/@x/batch";
import { batchSchema } from "../model/batch.schema";
import { batchKeys } from "./batch.keys";

// The API classifies a batch in small chunks on each read while it is processing, so asking again
// is what moves the work forward.
const POLL_INTERVAL_MS = 1500;

export function useBatch(id: string | undefined, options?: { pollIntervalMs?: number }) {
  const pollInterval = options?.pollIntervalMs ?? POLL_INTERVAL_MS;
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: batchKeys.detail(id ?? ""),
    queryFn: async () => {
      const data = await http.get(`/batches/${id}`);
      return parseResponse(batchSchema, data);
    },
    enabled: id !== undefined,
    retry: false,
    // Polls only while work is moving. A paused or complete batch, and a failed request, stop it;
    // a hidden tab pauses it through the default refetchIntervalInBackground: false.
    refetchInterval: (current) => {
      const batch = current.state.data;
      if (!batch || current.state.status === "error") return false;
      return batch.status === "processing" || batch.status === "throttled" ? pollInterval : false;
    },
  });

  // The counters and the rows come from separate requests, so a poll of the batch can be ahead of
  // the rows on screen. Refetch the rows whenever a counter or the status changes (and on the first
  // load). Unchanged counters never trigger it, so a row that gets no result cannot loop.
  const classified = query.data?.classified;
  const failed = query.data?.failed;
  const status = query.data?.status;
  useEffect(() => {
    if (id === undefined || status === undefined) return;
    void queryClient.invalidateQueries({ queryKey: batchKeys.itemLists(id) });
  }, [queryClient, id, classified, failed, status]);

  return query;
}

function buildQueryString(params: ClassificationsListParams): string {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.status?.length) query.set("status", params.status.join(","));
  if (params.sort) query.set("sort", params.sort);
  if (params.page) query.set("page", String(params.page));
  if (params.pageSize) query.set("pageSize", String(params.pageSize));
  const queryString = query.toString();
  return queryString ? `?${queryString}` : "";
}

export function useBatchItems(id: string | undefined, params: ClassificationsListParams = {}) {
  return useQuery({
    queryKey: batchKeys.items(id ?? "", params),
    queryFn: async () => {
      const data = await http.get(`/batches/${id}/items${buildQueryString(params)}`);
      return parseResponse(classificationListResponseSchema, data);
    },
    enabled: id !== undefined,
    placeholderData: keepPreviousData,
  });
}
