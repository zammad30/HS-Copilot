import { z } from "zod";
import { sessionRoleSchema } from "./session.schema";
import type { Session } from "./session.schema";

// GET /me (docs/api-contract.md, "Me"). One workspace per user for now.
export const meSchema = z.object({
  userId: z.string(),
  email: z.string(),
  name: z.string(),
  workspaces: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      role: sessionRoleSchema,
    }),
  ),
});
export type Me = z.infer<typeof meSchema>;

/** Maps /me to the UI session, or null when the account has no workspace to open. */
export function sessionFromMe(me: Me): Session | null {
  const workspace = me.workspaces[0];
  if (!workspace) return null;
  return {
    userId: me.userId,
    email: me.email,
    name: me.name,
    workspaceId: workspace.id,
    workspaceName: workspace.name,
    role: workspace.role,
  };
}
