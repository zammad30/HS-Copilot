import { z } from "zod";

export const memberRoleSchema = z.enum(["admin", "reviewer", "analyst"]);
export type MemberRole = z.infer<typeof memberRoleSchema>;

export const memberSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: memberRoleSchema,
  status: z.enum(["active", "invited"]),
  lastActiveAt: z.string().optional(),
  // Only in the POST /members/invite response, once. It must never reach a cached list.
  inviteToken: z.string().optional(),
});
export type Member = z.infer<typeof memberSchema>;

export const membersListResponseSchema = z.object({
  items: z.array(memberSchema),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});
export type MembersListResponse = z.infer<typeof membersListResponseSchema>;
