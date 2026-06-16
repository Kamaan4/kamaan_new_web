import type { CSSProperties } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';

/** Catch-all 404. Rendered inside RootLayout, so it keeps the site header + footer. */
export function NotFoundPage() {
  const wrap: CSSProperties = {
    minHeight: '68vh',
    display: 'grid',
    placeItems: 'center',
    textAlign: 'center',
    padding: 'calc(var(--site-nav-height, 64px) + clamp(3rem, 8vh, 6rem)) 1.5rem clamp(3rem, 8vh, 6rem)',
  };
  const code: CSSProperties = {
    fontFamily: 'var(--brand-font-impact)',
    fontSize: 'clamp(4.5rem, 16vw, 10rem)',
    lineHeight: 1,
    letterSpacing: '0.04em',
    color: 'var(--brand-orange)',
    margin: 0,
  };
  const heading: CSSProperties = {
    fontFamily: 'var(--brand-font-heading)',
    fontWeight: 700,
    fontSize: 'clamp(1.6rem, 4vw, 2.6rem)',
    color: 'var(--brand-ink)',
    margin: '0.4rem 0 1rem',
  };
  const lead: CSSProperties = {
    fontFamily: 'var(--brand-font-body)',
    fontSize: '1.05rem',
    lineHeight: 1.6,
    color: 'var(--brand-midnight)',
    opacity: 0.8,
    maxWidth: '46ch',
    margin: '0 auto 2rem',
  };
  const row: CSSProperties = { display: 'flex', gap: '0.8rem', justifyContent: 'center', flexWrap: 'wrap' };
  const btn: CSSProperties = {
    fontFamily: 'var(--brand-font-body)',
    fontWeight: 600,
    fontSize: '1rem',
    padding: '0.9rem 1.8rem',
    borderRadius: '999px',
    textDecoration: 'none',
    display: 'inline-flex',
    alignItems: 'center',
  };
  const primary: CSSProperties = { ...btn, background: 'var(--brand-ink)', color: 'var(--brand-ivory)' };
  const secondary: CSSProperties = {
    ...btn,
    background: 'transparent',
    color: 'var(--brand-ink)',
    border: '1.5px solid var(--brand-ink)',
  };

  return (
    <main style={wrap}>
      <Helmet>
        <title>Page not found · Kamaan</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <div>
        <p style={code}>404</p>
        <h1 style={heading}>This page wandered off.</h1>
        <p style={lead}>
          The link may be broken, or the page may have moved. Let’s get you back on track.
        </p>
        <div style={row}>
          <Link to="/" style={primary}>
            Back home
          </Link>
          <Link to="/services" style={secondary}>
            Browse services
          </Link>
        </div>
      </div>
    </main>
  );
}
