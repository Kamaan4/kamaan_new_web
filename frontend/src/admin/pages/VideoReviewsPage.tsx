import { AdminPageHeader } from '../components/ui';

export function VideoReviewsPage() {
  return (
    <>
      <AdminPageHeader title="Video reviews" />
      <div className="k-admin__card">
        <p className="k-admin__hint" style={{ margin: 0 }}>
          Video reviews are not wired up yet. Backend storage for video testimonials will be added in a
          future update.
        </p>
      </div>
    </>
  );
}
