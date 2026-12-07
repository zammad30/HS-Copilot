import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { http, parseResponse } from "@/shared/api";
import { sessionSchema } from "@/entities/session";

const AUTH_TIMEOUT_MS = 30_000;

const acceptInviteResponseSchema = z.object({ session: sessionSchema });

export interface AcceptInviteInput {
  token: string;
  name: string;
  password: string;
}

export function useAcceptInvite() {
  return useMutation({
    mutationFn: async (input: AcceptInviteInput) => {
      const data = await http.post("/auth/accept-invite", input, {
        signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
      });
      return parseResponse(acceptInviteResponseSchema, data).session;
    },
  });
}
