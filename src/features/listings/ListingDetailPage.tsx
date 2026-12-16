import { Link, useParams } from "react-router-dom";
import { isAccessDenied } from "@/api";
import { Button } from "@/components/common/Button";
import { EmptyState } from "@/components/common/EmptyState";
import { formatPerDay } from "@/lib/format";
import { CATEGORY_LABELS } from "./categories";
import { useListing } from "./hooks";

export function ListingDetailPage() {
  const { listingId = "" } = useParams();
  const listing = useListing(listingId);

  if (listing.isPending) return <p className="page muted">Loading…</p>;
  if (listing.isError) {
    return (
      <div className="page">
        <EmptyState
          headingLevel={1}
          title={isAccessDenied(listing.error) ? "This listing isn't available" : "This listing didn't load"}
          action={<Link to="/">Back to search</Link>}
        />
      </div>
    );
  }

  const item = listing.data;
  return (
    <div className="page">
      <p className="muted">
        <Link to={`/?category=${item.category}`}>{CATEGORY_LABELS[item.category]}</Link>
      </p>
      <h1>{item.title}</h1>
      <p>{item.description}</p>
      <p className="muted">
        {formatPerDay(item.dailyPrice)} · {item.city}
      </p>
      {/* TODO: booking requests ship with the checkout work. */}
      <Button size="l" aria-disabled="true" title="Booking requests open soon">
        Request to book
      </Button>
    </div>
  );
}
