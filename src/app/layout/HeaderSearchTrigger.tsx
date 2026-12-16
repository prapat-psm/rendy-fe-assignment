interface HeaderSearchTriggerProps {
  title: string;
  description: string;
  expanded: boolean;
  onClick: () => void;
}

export function HeaderSearchTrigger({ title, description, expanded, onClick }: HeaderSearchTriggerProps) {
  return (
    <button
      type="button"
      className="search-trigger"
      aria-label="Search listings"
      aria-expanded={expanded}
      onClick={onClick}
    >
      <span className="search-trigger__icon" aria-hidden="true">⌕</span>
      <span className="search-trigger__text">
        <span className="search-trigger__title">{title}</span>
        <span className="search-trigger__description">{description}</span>
      </span>
    </button>
  );
}
