/** Full-viewport shell while the lazy white-label chunk loads — keeps nav/footer from collapsing together. */
export function WhiteLabelPageFallback() {
  return (
    <div className="route-loading-shell route-loading-shell--wl" aria-busy="true" aria-label="Loading white-label page">
      <div className="route-loading-shell__hero">
        <span className="route-loading-shell__eyebrow">Partner programme</span>
        <div className="route-loading-shell__title" aria-hidden />
        <div className="route-loading-shell__line" aria-hidden />
        <div className="route-loading-shell__line route-loading-shell__line--short" aria-hidden />
      </div>
    </div>
  );
}
