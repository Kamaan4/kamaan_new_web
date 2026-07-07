import { Helmet } from 'react-helmet-async';

/**
 * Renders one or more schema.org JSON-LD blocks into <head>. Pass builder output
 * from `@/lib/structuredData`. react-helmet-async keeps these in sync per route.
 */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  const blocks = Array.isArray(data) ? data : [data];
  return (
    <Helmet>
      {blocks.map((block, i) => (
        <script key={i} type="application/ld+json">
          {JSON.stringify(block)}
        </script>
      ))}
    </Helmet>
  );
}
