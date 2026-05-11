import { useEffect } from 'react';

/**
 * Legacy admin dashboard remains at /admin.html (PHP session + vanilla JS).
 * This route keeps a lazy chunk boundary for optional future React admin work.
 */
export default function AdminLanding() {
  useEffect(() => {
    window.location.replace(`${window.location.origin}/admin.html`);
  }, []);
  return (
    <main style={{ padding: '2rem', fontFamily: 'system-ui' }}>
      <p>Opening the admin dashboard…</p>
    </main>
  );
}
