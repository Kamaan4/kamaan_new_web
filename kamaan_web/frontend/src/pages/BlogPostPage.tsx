import '@/css/blog.css';
import '@/css/blog-post.css';
import { useQuery } from '@tanstack/react-query';
import { Seo } from '@/components/Seo';
import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiFetch, type BlogPostRow } from '@/lib/api';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import { sanitizeBlogHtml } from '@/lib/sanitizeBlogHtml';
import { formatDate } from '@/lib/blogUtils';
import { JsonLd } from '@/components/JsonLd';
import { articleJsonLd, breadcrumbJsonLd } from '@/lib/structuredData';

export function BlogPostPage() {
  const { slug: slugParam } = useParams();
  const slug = (slugParam || '').trim();

  const { data: post, error, isLoading, isError } = useQuery({
    queryKey: ['blog-post', slug],
    queryFn: () => apiFetch<BlogPostRow>(`/api/blog-posts.php?slug=${encodeURIComponent(slug)}`),
    enabled: Boolean(slug),
  });

  useEffect(() => {
    document.body.classList.add('blog-page', 'blog-post-page');
    return () => document.body.classList.remove('blog-page', 'blog-post-page');
  }, []);

  useEffect(() => {
    const readProgressEl = document.getElementById('blog-read-progress');
    const readProgressFill = readProgressEl?.querySelector('.blog-read-progress__fill') as HTMLElement | null;
    if (!readProgressFill || !readProgressEl || readProgressEl.hidden) return;

    let raf: number | null = null;
    const updateReadProgress = () => {
      const docEl = document.documentElement;
      const scrollTop = window.scrollY || docEl.scrollTop || 0;
      const scrollable = docEl.scrollHeight - window.innerHeight;
      const p = scrollable <= 0 ? 1 : Math.min(1, Math.max(0, scrollTop / scrollable));
      readProgressFill.style.transform = `scaleX(${p})`;
      readProgressEl.setAttribute('aria-valuenow', String(Math.round(p * 100)));
    };
    const schedule = () => {
      if (raf != null) return;
      raf = window.requestAnimationFrame(() => {
        raf = null;
        updateReadProgress();
      });
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    schedule();
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (raf != null) window.cancelAnimationFrame(raf);
    };
  }, [post]);

  if (!slug) {
    return (
      <main className="blog-post-main">
        <p className="blog-post-error" role="alert">
          Missing article slug.
        </p>
      </main>
    );
  }

  const errMsg = error instanceof Error ? error.message : String(error || '');

  return (
    <>
      {post ? (
        <>
          <Seo
            title={`${post.meta_title || post.title || 'Blog'} · Kamaan`}
            description={post.meta_excerpt || post.meta_title || post.title || ''}
            image={post.image_url ? resolveMediaUrl(post.image_url) : undefined}
            type="article"
          />
          <JsonLd
            data={[
              articleJsonLd({
                title: post.title || post.meta_title || 'Kamaan',
                description: post.meta_excerpt || post.preview_text || '',
                image: post.image_url ? resolveMediaUrl(post.image_url) : undefined,
                path: `/blog/${post.slug || slug}`,
                datePublished: post.published_at,
                author: post.author,
              }),
              breadcrumbJsonLd([
                { name: 'Home', path: '/' },
                { name: 'Blog', path: '/blog' },
                { name: post.title || 'Article', path: `/blog/${post.slug || slug}` },
              ]),
            ]}
          />
        </>
      ) : (
        <Seo title="Blog · Kamaan" />
      )}
      <div
        className="blog-read-progress"
        id="blog-read-progress"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={0}
        aria-label="Article read progress"
        hidden={!post}
      >
        <span className="blog-read-progress__fill" aria-hidden="true" />
      </div>

      <main className="blog-post-main">
        {isError ? (
          <p className="blog-post-error" role="alert">
            {errMsg}
          </p>
        ) : null}
        {isLoading ? (
          <article className="blog-post-skeleton" aria-busy="true" aria-label="Loading article">
            <div className="blog-post-skeleton__block blog-post-skeleton__title" />
            <div className="blog-post-skeleton__block blog-post-skeleton__media" />
            <div className="blog-post-skeleton__meta" aria-hidden="true">
              <span />
              <span />
            </div>
            <div className="blog-post-skeleton__body" aria-hidden="true">
              <div className="blog-post-skeleton__line" />
              <div className="blog-post-skeleton__line blog-post-skeleton__line--mid" />
              <div className="blog-post-skeleton__line" />
              <div className="blog-post-skeleton__line blog-post-skeleton__line--short" />
              <div className="blog-post-skeleton__line" />
              <div className="blog-post-skeleton__line blog-post-skeleton__line--mid" />
            </div>
          </article>
        ) : null}
        {post && !isError ? (
          <article className="blog-post-article" id="blog-post-article">
            <h1 className="blog-post-title" id="blog-post-title">
              {post.title}
            </h1>
            {(() => {
              const coverSrc = resolveMediaUrl(String(post.image_url || ''));
              return coverSrc ? (
                <div className="blog-post-media">
                  <img
                    id="blog-post-image"
                    src={coverSrc}
                    alt={post.title || ''}
                    width={1200}
                    height={675}
                    loading="eager"
                    decoding="async"
                  />
                </div>
              ) : null;
            })()}
            <div className="blog-post-meta">
              <span id="blog-post-author">{post.author ? `Author: ${post.author}` : ''}</span>
              <span id="blog-post-date">
                {post.published_at ? `Posted on ${formatDate(post.published_at)}` : ''}
              </span>
            </div>
            <div
              className="blog-post-body"
              id="blog-post-body"
              dangerouslySetInnerHTML={{ __html: sanitizeBlogHtml(post.content_html || '') }}
            />
            <p className="blog-post-back">
              <Link to="/blog">← All blogs</Link>
            </p>
          </article>
        ) : null}
      </main>
    </>
  );
}
