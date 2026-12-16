export interface LoadingOverlayProps {
  visible: boolean;
  label?: string;
}

/** Covers its positioned parent while something loads. */
export function LoadingOverlay({ visible, label = "Loading…" }: LoadingOverlayProps) {
  if (!visible) return null;
  return (
    <div className="loading-overlay" role="status" aria-live="polite">
      <span className="loading-overlay__spinner" aria-hidden="true" />
      <span className="loading-overlay__label">{label}</span>
    </div>
  );
}
