import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useApi, type IdVerificationState } from "@/api";
import { Button } from "@/components/common/Button";
import { EmptyState } from "@/components/common/EmptyState";
import { profileQueryKey, useProfile } from "@/features/profile/useProfile";

const ID_STATUS: Record<IdVerificationState, string> = {
  unverified: "Not started",
  pending: "We're checking your ID",
  verified: "Verified",
  rejected: "We couldn't verify this ID",
};

export function TrustCenterPage() {
  const api = useApi();
  const queryClient = useQueryClient();
  const profile = useProfile();
  const startCheck = useMutation({
    mutationFn: () => api.startIdVerification(),
    onSuccess: (updated) => queryClient.setQueryData(profileQueryKey, updated),
  });

  if (profile.isPending) return <p className="page muted">Loading…</p>;
  if (profile.isError) return <EmptyState title="The Trust Center didn't load" announce />;

  const { idVerification, emailVerified } = profile.data;
  return (
    <div className="page stack">
      <h1>Trust Center</h1>
      <p className="muted">Verified members can lend on Lendlot, and renters see a badge on their listings.</p>

      <section className="card stack" aria-labelledby="id-heading">
        <h2 id="id-heading">ID verification</h2>
        <p>
          Status: <strong>{ID_STATUS[idVerification]}</strong>
        </p>
        {idVerification === "unverified" || idVerification === "rejected" ? (
          <div className="row">
            <Button onClick={() => startCheck.mutate()} loading={startCheck.isPending}>
              Start ID check
            </Button>
          </div>
        ) : null}
      </section>

      <section className="card stack" aria-labelledby="email-heading">
        <h2 id="email-heading">Email</h2>
        <p>
          Status: <strong>{emailVerified ? "Verified" : "Not verified"}</strong>
        </p>
        {emailVerified ? null : <Link to="/account/verify-email">Verify email</Link>}
      </section>
    </div>
  );
}
