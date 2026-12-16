import type { ReactNode } from "react";

export interface EmptyStateProps {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  headingLevel?: 1 | 2 | 3;
  /** Announce the state to screen readers when it appears (errors). */
  announce?: boolean;
}

export function EmptyState({ title, description, action, headingLevel = 2, announce = false }: EmptyStateProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <section className="empty-state" role={announce ? "alert" : undefined}>
      <Heading className="empty-state__title">{title}</Heading>
      {description ? <p className="empty-state__description">{description}</p> : null}
      {action ? <div className="empty-state__action">{action}</div> : null}
    </section>
  );
}
