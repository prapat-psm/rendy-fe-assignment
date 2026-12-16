import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useApi } from "@/api";
import { Button } from "@/components/common/Button";
import { EmptyState } from "@/components/common/EmptyState";
import { profileQueryKey, refreshSessionClaims, useProfile } from "./useProfile";

/**
 * Where the "verify your email" link lands. There is no mail service in this build: the button stands in for
 * opening the link from the email.
 */
export function VerifyEmailPage() {
  const api = useApi();
  const queryClient = useQueryClient();
  const profile = useProfile();
  const verify = useMutation({
    mutationFn: async () => {
      await api.verifyEmail();
      // The catalog checks the claim in the session, which was issued before the email was verified.
      // Re-issue it now so the member can publish without signing out and in. If this fails the email is
      // still verified, so don't report a failure: listing changes re-issue the session when refused.
      await refreshSessionClaims(api, queryClient).catch(() => undefined);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileQueryKey }),
  });

  if (profile.isPending) return <p className="page muted">Loading…</p>;
  if (profile.isError) return <EmptyState title="Your account didn't load" announce />;

  if (profile.data.emailVerified) {
    return (
      <div className="page">
        <EmptyState
          headingLevel={1}
          title="Your email is verified"
          description={`We'll use ${profile.data.email} for booking updates.`}
          action={<Link to="/account/profile">Back to your profile</Link>}
        />
      </div>
    );
  }

  return (
    <div className="page">
      <div className="card stack">
        <h1>Verify your email</h1>
        <p>
          We sent a link to <strong>{profile.data.email}</strong>. Open it to confirm the address is yours.
        </p>
        {verify.isError ? (
          <p className="field__error" role="alert">
            That didn't work. Try again.
          </p>
        ) : null}
        <div className="row">
          <Button onClick={() => verify.mutate()} loading={verify.isPending}>
            Verify email
          </Button>
        </div>
      </div>
    </div>
  );
}
