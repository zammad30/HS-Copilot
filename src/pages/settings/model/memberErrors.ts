import { ApiError } from "@/shared/api";

/** Plain-language text for a failed member change; anything unexpected keeps the caller's own line. */
export function memberErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.code === "cannot_modify_self") return "You can't change or remove your own account.";
    if (error.code === "last_admin") return "You can't remove or demote the last admin.";
    if (error.code === "forbidden") return "Only admins can manage members.";
  }
  return fallback;
}
