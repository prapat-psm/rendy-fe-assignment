import { useRef, useState } from "react";
import { isEmailNotVerified, type Listing, type ListingDraft } from "@/api";
import { Button } from "@/components/common/Button";
import { EmptyState } from "@/components/common/EmptyState";
import { useToast } from "@/components/common/Toast";
import { useProfile } from "@/features/profile/useProfile";
import { formatPerDay } from "@/lib/format";
import { EmailVerificationNotice, IdVerificationNotice, type UnverifiedIdState } from "./LendingNotices";
import { ListingWizard } from "./ListingWizard";
import { useCreateListing, useMyListings, useUpdateListing } from "./hooks";

type WizardState = { mode: "create" } | { mode: "edit"; listing: Listing } | null;

export function MyListingsPage() {
  const listings = useMyListings();
  const profile = useProfile();
  const createListing = useCreateListing();
  const updateListing = useUpdateListing();
  const toast = useToast();
  const [wizard, setWizard] = useState<WizardState>(null);
  // Bumped whenever the member opens or closes a wizard. The async ID check only acts if nothing changed
  // while it waited, so a late answer never replaces or reopens a wizard the member has moved on from.
  const wizardIntent = useRef(0);
  const [idNotice, setIdNotice] = useState<UnverifiedIdState | null>(null);
  const [checkingId, setCheckingId] = useState(false);
  /** Where to show the "verify your email" notice: in the wizard (publish, save) or above the list (hide, show). */
  const [emailBlocked, setEmailBlocked] = useState<"wizard" | "list" | null>(null);

  const showGenericError = () => toast.error("Something went wrong. Please try again.");

  const failedIn = (where: "wizard" | "list") => (error: unknown) => {
    if (isEmailNotVerified(error)) setEmailBlocked(where);
    else showGenericError();
  };

  const openWizard = (next: Exclude<WizardState, null>) => {
    setIdNotice(null);
    setEmailBlocked(null);
    wizardIntent.current += 1;
    setWizard(next);
  };

  const closeWizard = () => {
    wizardIntent.current += 1;
    setWizard(null);
    setEmailBlocked(null);
  };

  // Lending rule for now: the wizard needs a verified ID. The API separately needs a verified email.
  // A verified answer from the cache opens the wizard at once. Anything else (including no answer yet) is
  // checked with the server first, so a member who has just passed the ID check is not turned away by a
  // stale profile. If the check fails we keep the wizard closed rather than guess.
  const requestAddListing = async () => {
    setIdNotice(null);
    setEmailBlocked(null);
    let idVerification = profile.data?.idVerification;
    if (idVerification !== "verified") {
      const intent = wizardIntent.current;
      setCheckingId(true);
      let result;
      try {
        result = await profile.refetch();
      } finally {
        setCheckingId(false);
      }
      if (wizardIntent.current !== intent) return;
      if (!result.isSuccess) {
        toast.error("We couldn't check your account. Please try again.");
        return;
      }
      idVerification = result.data.idVerification;
    }
    if (idVerification === "verified") openWizard({ mode: "create" });
    else setIdNotice(idVerification);
  };

  const submitWizard = (draft: ListingDraft) => {
    setEmailBlocked(null);
    if (wizard?.mode === "edit") {
      updateListing.mutate(
        { id: wizard.listing.id, patch: draft },
        {
          onSuccess: () => {
            closeWizard();
            toast.success("Changes saved");
          },
          onError: failedIn("wizard"),
        },
      );
      return;
    }
    createListing.mutate(draft, {
      onSuccess: () => {
        closeWizard();
        toast.success("Your listing is live");
      },
      onError: failedIn("wizard"),
    });
  };

  const toggleListed = (listing: Listing) => {
    setEmailBlocked(null);
    updateListing.mutate(
      { id: listing.id, patch: { listed: !listing.listed } },
      {
        onSuccess: () => toast.success(listing.listed ? "Hidden from search" : "Back in search"),
        onError: failedIn("list"),
      },
    );
  };

  return (
    <div className="page">
      <div className="page__header">
        <h1>My listings</h1>
        <Button onClick={() => void requestAddListing()} loading={checkingId}>
          Add listing
        </Button>
      </div>

      {idNotice ? <IdVerificationNotice state={idNotice} /> : null}
      {emailBlocked === "list" ? <EmailVerificationNotice /> : null}

      {listings.isPending ? (
        <p className="muted">Loading your listings…</p>
      ) : listings.isError ? (
        <EmptyState title="Your listings didn't load" announce action={<Button onClick={() => void listings.refetch()}>Try again</Button>} />
      ) : listings.data.length === 0 ? (
        <EmptyState title="You haven't listed anything yet" description="Earn from the things you rarely use." />
      ) : (
        <ul className="stack" aria-label="Your listings">
          {listings.data.map((listing) => (
            <li key={listing.id} className="card row my-listing">
              <div className="my-listing__main">
                <p className="my-listing__title">{listing.title}</p>
                <p className="muted">{formatPerDay(listing.dailyPrice)} · {listing.city}</p>
              </div>
              <span className="status-pill">{listing.listed ? "Listed" : "Hidden"}</span>
              <Button variant="ghost" aria-label={`Edit ${listing.title}`} onClick={() => openWizard({ mode: "edit", listing })}>
                Edit
              </Button>
              <Button
                variant="ghost"
                aria-label={`${listing.listed ? "Hide" : "Show"} ${listing.title}`}
                onClick={() => toggleListed(listing)}
                disabled={updateListing.isPending}
              >
                {listing.listed ? "Hide" : "Show"}
              </Button>
            </li>
          ))}
        </ul>
      )}

      <ListingWizard
        isOpen={wizard !== null}
        listing={wizard?.mode === "edit" ? wizard.listing : null}
        onClose={closeWizard}
        onSubmit={submitWizard}
        submitting={createListing.isPending || updateListing.isPending}
        error={emailBlocked === "wizard" ? <EmailVerificationNotice /> : null}
      />
    </div>
  );
}
