import { useId } from "react";
import { Link } from "react-router-dom";
import type { IdVerificationState } from "@/api";
import "./listings.css";

export type UnverifiedIdState = Exclude<IdVerificationState, "verified">;

const ID_NOTICE: Record<UnverifiedIdState, { title: string; body: string }> = {
  unverified: {
    title: "Verify your ID to start lending",
    body: "Only members with a verified ID can add listings. The check takes a few minutes in the Trust Center.",
  },
  pending: {
    title: "We're still checking your ID",
    body: "You can add listings as soon as your ID is verified. You can follow the check in the Trust Center.",
  },
  rejected: {
    title: "We couldn't verify your ID",
    body: "Only members with a verified ID can add listings. You can try the check again in the Trust Center.",
  },
};

/** Shown instead of the add-listing wizard when the member's ID is not verified. */
export function IdVerificationNotice({ state }: { state: UnverifiedIdState }) {
  const titleId = useId();
  const { title, body } = ID_NOTICE[state];
  return (
    <section className="banner stack lending-notice" role="alert" aria-labelledby={titleId}>
      <h2 id={titleId} className="lending-notice__title">
        {title}
      </h2>
      <p>{body}</p>
      <Link to="/trust">Go to the Trust Center</Link>
    </section>
  );
}
