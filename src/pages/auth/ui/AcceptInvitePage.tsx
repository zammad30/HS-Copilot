import { useDocumentTitle } from "@/shared/lib/useDocumentTitle";
import { AcceptInviteForm } from "./AcceptInviteForm";
import { AuthShell } from "./AuthShell";

export function AcceptInvitePage() {
  useDocumentTitle("Accept invite | HS Copilot");

  return (
    <AuthShell>
      <AcceptInviteForm />
    </AuthShell>
  );
}
