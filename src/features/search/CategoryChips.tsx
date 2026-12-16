import { Link } from "react-router-dom";
import type { CategorySlug } from "@/api";
import { CATEGORY_LABELS } from "@/features/listings/categories";
import { cn } from "@/lib/cn";

export function CategoryChips({ active }: { active?: CategorySlug }) {
  return (
    <nav aria-label="Categories" className="row category-chips">
      <Link to="/" className={cn("status-pill", !active && "status-pill--active")} aria-current={!active ? "page" : undefined}>
        All
      </Link>
      {(Object.keys(CATEGORY_LABELS) as CategorySlug[]).map((slug) => (
        <Link
          key={slug}
          to={`/?category=${slug}`}
          className={cn("status-pill", active === slug && "status-pill--active")}
          aria-current={active === slug ? "page" : undefined}
        >
          {CATEGORY_LABELS[slug]}
        </Link>
      ))}
    </nav>
  );
}
