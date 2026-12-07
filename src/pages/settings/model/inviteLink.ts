import { routes } from "@/shared/config";

/** The link a new member opens to accept an invite. The token is encoded so any character survives. */
export function buildInviteLink(token: string, origin: string = window.location.origin): string {
  return `${origin}${routes.acceptInvite}?token=${encodeURIComponent(token)}`;
}
