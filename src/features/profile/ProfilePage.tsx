import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { isApiError, useApi } from "@/api";
import { Button } from "@/components/common/Button";
import { EmptyState } from "@/components/common/EmptyState";
import { Input } from "@/components/common/Input";
import { useToast } from "@/components/common/Toast";
import { AvatarUploadSection } from "./avatar/AvatarUploadSection";
import { NotificationPreferences } from "./NotificationPreferences";
import { profileQueryKey, useProfile } from "./useProfile";

export function ProfilePage() {
  const api = useApi();
  const queryClient = useQueryClient();
  const toast = useToast();
  const profile = useProfile();
  const [displayName, setDisplayName] = useState("");

  useEffect(() => {
    if (profile.data) setDisplayName(profile.data.displayName);
  }, [profile.data]);

  const saveName = useMutation({
    mutationFn: (name: string) => api.updateProfile({ displayName: name }),
    onSuccess: (updated) => {
      queryClient.setQueryData(profileQueryKey, updated);
      toast.success("Name saved");
    },
  });

  if (profile.isPending) return <p className="page muted">Loading your profile…</p>;
  if (profile.isError) return <EmptyState title="Your profile didn't load" announce />;

  const { data } = profile;
  return (
    <div className="page stack">
      <h1>Profile</h1>
      <AvatarUploadSection avatarUrl={data.avatarUrl} displayName={data.displayName} />

      <section className="card stack" aria-labelledby="details-heading">
        <h2 id="details-heading">Your details</h2>
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            saveName.mutate(displayName.trim());
          }}
        >
          <Input
            label="Display name"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            error={saveName.isError && isApiError(saveName.error) ? saveName.error.message : null}
          />
          <div className="row">
            <Button type="submit" loading={saveName.isPending} disabled={displayName.trim() === data.displayName}>
              Save name
            </Button>
          </div>
        </form>
        <div className="row">
          <span>{data.email}</span>
          {data.emailVerified ? (
            <span className="status-pill">Verified</span>
          ) : (
            <>
              <span className="status-pill">Not verified</span>
              <Link to="/account/verify-email">Verify email</Link>
            </>
          )}
        </div>
      </section>

      <NotificationPreferences />
    </div>
  );
}
