import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { useApi } from "@/api";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingOverlay } from "@/components/common/LoadingOverlay";
import { CategoryChips } from "./CategoryChips";
import { ListingCard } from "./ListingCard";
import { queryFromParams, searchSignature } from "./searchDraft";
import { searchResultsQueryOptions } from "./searchQueries";

export function HomePage() {
  const api = useApi();
  const [searchParams] = useSearchParams();
  const query = queryFromParams(searchParams);
  const results = useQuery(searchResultsQueryOptions(api, query));

  return (
    <div className="page">
      <CategoryChips active={query.category} />
      <section aria-label="Search results" className="results" style={{ position: "relative" }}>
        {results.isError ? (
          <EmptyState
            title="Search isn't working right now"
            description="Check your connection and try again."
            announce
            action={<button type="button" onClick={() => void results.refetch()}>Try again</button>}
          />
        ) : results.data && results.data.items.length === 0 ? (
          <EmptyState
            title="Nothing matches yet"
            description={query.q ? `No listings for “${query.q}”. Try a shorter word or clear the filters.` : "Try another category."}
          />
        ) : (
          <>
            {results.data ? <p className="muted">{results.data.total} listings</p> : null}
            {/* A new search starts at the top of a fresh grid. */}
            <ul key={searchSignature(searchParams)} className="results__grid">
              {results.data?.items.map((listing) => (
                <li key={listing.id}>
                  <ListingCard listing={listing} />
                </li>
              ))}
            </ul>
          </>
        )}
        <LoadingOverlay visible={results.isFetching && !results.data} label="Searching…" />
      </section>
      <p className="muted">
        Have something to lend? <Link to="/lend">List it on Lendlot</Link>.
      </p>
    </div>
  );
}
