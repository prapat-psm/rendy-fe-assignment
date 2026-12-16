import { Link } from "react-router-dom";
import { EmptyState } from "@/components/common/EmptyState";

export function NotFoundPage() {
  return (
    <div className="page">
      <EmptyState title="We couldn't find that page" headingLevel={1} action={<Link to="/">Back to search</Link>} />
    </div>
  );
}
