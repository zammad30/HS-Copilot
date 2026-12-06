import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { http, parseResponse } from "@/shared/api";
import { sessionSchema } from "@/entities/session";
import type { SignInValues } from "../model/auth.schema";

const AUTH_TIMEOUT_MS = 30_000;

const signInResponseSchema = z.object({ session: sessionSchema });

export function useSignIn() {
  return useMutation({
    mutationFn: async (values: SignInValues) => {
      const data = await http.post("/auth/sign-in", values, {
        signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
      });
      return parseResponse(signInResponseSchema, data).session;
    },
  });
}
