import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Eyebrow } from "@/shared/ui/Eyebrow";
import { FormField } from "@/shared/ui/FormField";
import { TextInput } from "@/shared/ui/TextInput";
import { Button } from "@/shared/ui/Button";
import { Banner } from "@/shared/ui/Banner";
import { routes } from "@/shared/config";
import { useSetSession } from "@/entities/session";
import { acceptInviteSchema, fieldErrorsFrom } from "../model/auth.schema";
import {
  authErrorMessage,
  isEmailTaken,
  isInvalidInvite,
  isRetryableAuthError,
} from "../model/authErrors";
import { useAcceptInvite } from "../api/acceptInvite.mutation";
import styles from "./AuthForm.module.scss";

const GENERIC_COPY = "We couldn't accept this invite. Check your details and try again.";
const EMAIL_TAKEN_COPY = "An account with this email already exists. Sign in instead.";
const INVALID_INVITE_COPY =
  "This invite link is invalid or has expired. Ask an admin to send a new one.";

export function AcceptInviteForm() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setSession = useSetSession();
  const acceptInvite = useAcceptInvite();

  // The token is used exactly as URLSearchParams decoded it from the link: never trimmed or
  // re-encoded. An absent or blank token means the link is broken, and the API is never called.
  const token = searchParams.get("token");
  const hasToken = token !== null && token.trim() !== "";

  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [bannerError, setBannerError] = useState<string | undefined>(undefined);
  const [isLinkRejected, setIsLinkRejected] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  if (!hasToken || isLinkRejected) {
    return (
      <>
        <Eyebrow>Accept invite</Eyebrow>
        <h1>This invite link isn&rsquo;t valid</h1>
        <p>{INVALID_INVITE_COPY}</p>
        <Link className={styles.backLink} to={routes.signIn}>
          Go to sign in
        </Link>
      </>
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBannerError(undefined);

    const result = acceptInviteSchema.safeParse({ name, password });
    const fieldErrors = fieldErrorsFrom(result);
    setErrors(fieldErrors);
    if (!result.success) {
      if (fieldErrors.name) nameRef.current?.focus();
      else if (fieldErrors.password) passwordRef.current?.focus();
      return;
    }
    if (token === null) return;

    acceptInvite.mutate(
      { token, ...result.data },
      {
        onSuccess: (session) => {
          setSession(session);
          navigate(routes.home, { replace: true });
        },
        onError: (error) => {
          if (isInvalidInvite(error)) {
            setIsLinkRejected(true);
            return;
          }
          setBannerError(
            isEmailTaken(error) ? EMAIL_TAKEN_COPY : authErrorMessage(error, GENERIC_COPY),
          );
          if (!isRetryableAuthError(error)) setPassword("");
        },
      },
    );
  }

  return (
    <>
      <Eyebrow>Accept invite</Eyebrow>
      <h1>Join your team&rsquo;s workspace</h1>
      <p>Choose your name and a password to finish setting up your account.</p>

      {bannerError && <Banner className={styles.banner}>{bannerError}</Banner>}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <FormField label="Full name" error={errors.name}>
          <TextInput
            ref={nameRef}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Alex Morgan"
            autoComplete="name"
            disabled={acceptInvite.isPending}
          />
        </FormField>

        <FormField label="Password" error={errors.password}>
          <TextInput
            ref={passwordRef}
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="At least 8 characters"
            autoComplete="new-password"
            disabled={acceptInvite.isPending}
          />
        </FormField>

        <Button type="submit" isLoading={acceptInvite.isPending} disabled={acceptInvite.isPending}>
          Create account
        </Button>
      </form>

      <div className={styles.switchLine}>
        <span>Already have an account?</span>
        <Link to={routes.signIn}>Sign in</Link>
      </div>
    </>
  );
}
