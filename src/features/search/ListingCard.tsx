import { Link } from "react-router-dom";
import type { Listing } from "@/api";
import { formatPerDay } from "@/lib/format";

export function ListingCard({ listing }: { listing: Listing }) {
  return (
    <article className="listing-card card">
      <div className="listing-card__image" aria-hidden="true">
        {listing.imageUrl ? <img src={listing.imageUrl} alt="" /> : <span>{listing.title.slice(0, 1)}</span>}
      </div>
      <h3 className="listing-card__title">
        <Link to={`/listings/${listing.id}`}>{listing.title}</Link>
      </h3>
      <p className="muted">
        {formatPerDay(listing.dailyPrice)} · {listing.city}
      </p>
    </article>
  );
}
