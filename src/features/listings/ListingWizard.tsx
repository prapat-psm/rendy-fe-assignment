import { useEffect, useState, type ReactNode } from "react";
import type { CategorySlug, Listing, ListingDraft } from "@/api";
import { Button } from "@/components/common/Button";
import { Input } from "@/components/common/Input";
import { SlideOutDrawer } from "@/components/common/SlideOutDrawer";
import { CATEGORY_LABELS } from "./categories";

type Step = "details" | "pricing";

interface ListingWizardProps {
  isOpen: boolean;
  /** The listing being edited; none to add a new one. */
  listing?: Listing | null;
  onClose: () => void;
  onSubmit: (draft: ListingDraft) => void;
  submitting?: boolean;
  /** Shown above the buttons on the last step. */
  error?: ReactNode;
}

const emptyDraft = (): ListingDraft => ({ title: "", description: "", category: "tools", dailyPrice: 0, city: "" });

const draftOf = (listing: Listing): ListingDraft => ({
  title: listing.title,
  description: listing.description,
  category: listing.category,
  dailyPrice: listing.dailyPrice,
  city: listing.city,
});

export function ListingWizard({ isOpen, listing, onClose, onSubmit, submitting = false, error }: ListingWizardProps) {
  const [step, setStep] = useState<Step>("details");
  const [draft, setDraft] = useState<ListingDraft>(emptyDraft);
  const [priceText, setPriceText] = useState("");
  const [titleError, setTitleError] = useState<string | null>(null);
  const [priceError, setPriceError] = useState<string | null>(null);
  const isEdit = Boolean(listing);

  useEffect(() => {
    if (!isOpen) return;
    const initial = listing ? draftOf(listing) : emptyDraft();
    setDraft(initial);
    setPriceText(initial.dailyPrice ? String(initial.dailyPrice) : "");
    setStep("details");
    setTitleError(null);
    setPriceError(null);
  }, [isOpen, listing]);

  const goToPricing = () => {
    if (!draft.title.trim()) {
      setTitleError("Give your listing a title");
      return;
    }
    setTitleError(null);
    setStep("pricing");
  };

  const submit = () => {
    const price = Number(priceText);
    if (!Number.isInteger(price) || price <= 0) {
      setPriceError("Enter a daily price in whole dollars");
      return;
    }
    setPriceError(null);
    onSubmit({ ...draft, title: draft.title.trim(), city: draft.city.trim(), dailyPrice: price });
  };

  return (
    <SlideOutDrawer
      isOpen={isOpen}
      title={isEdit ? "Edit listing" : "Add a listing"}
      onClose={onClose}
      footer={
        step === "details" ? (
          <>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={goToPricing}>Continue</Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={() => setStep("details")} disabled={submitting}>
              Back
            </Button>
            <Button onClick={submit} loading={submitting}>
              {isEdit ? "Save changes" : "Publish listing"}
            </Button>
          </>
        )
      }
    >
      <p className="muted">Step {step === "details" ? 1 : 2} of 2</p>
      {step === "details" ? (
        <div className="stack">
          <Input label="Title" value={draft.title} error={titleError} onChange={(event) => setDraft({ ...draft, title: event.target.value })} />
          <div className="field">
            <label className="field__label" htmlFor="listing-category">
              Category
            </label>
            <select
              id="listing-category"
              className="select"
              value={draft.category}
              onChange={(event) => setDraft({ ...draft, category: event.target.value as CategorySlug })}
            >
              {Object.entries(CATEGORY_LABELS).map(([slug, label]) => (
                <option key={slug} value={slug}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="listing-description">
              Description
            </label>
            <textarea
              id="listing-description"
              className="textarea"
              value={draft.description}
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
            />
          </div>
        </div>
      ) : (
        <div className="stack">
          <Input label="Daily price" inputMode="numeric" value={priceText} error={priceError} onChange={(event) => setPriceText(event.target.value)} />
          <Input label="City" value={draft.city} onChange={(event) => setDraft({ ...draft, city: event.target.value })} />
          {error}
        </div>
      )}
    </SlideOutDrawer>
  );
}
