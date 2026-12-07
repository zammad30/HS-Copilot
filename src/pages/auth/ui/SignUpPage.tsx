import { useDocumentTitle } from "@/shared/lib/useDocumentTitle";
import { useWakeBackend } from "@/shared/api";
import { AuthForm } from "./AuthForm";
import { AuthShell } from "./AuthShell";
import { RedirectIfSignedIn } from "./RedirectIfSignedIn";

export function SignUpPage() {
  useWakeBackend();
  useDocumentTitle("Create account | HS Copilot");

  return (
    <RedirectIfSignedIn>
      <AuthShell>
        <AuthForm mode="sign-up" />
      </AuthShell>
    </RedirectIfSignedIn>
  );
}
