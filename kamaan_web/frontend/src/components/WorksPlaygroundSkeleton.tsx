type WorksPlaygroundSkeletonProps = {
  count?: number;
};

/** Placeholder grid cards while playground data loads — matches final card aspect ratio. */
export function WorksPlaygroundSkeleton({ count = 4 }: WorksPlaygroundSkeletonProps) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="works-playground-card-skeleton" aria-hidden="true" />
      ))}
    </>
  );
}
