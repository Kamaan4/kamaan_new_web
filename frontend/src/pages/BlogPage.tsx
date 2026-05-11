import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { useEffect, useLayoutEffect, useState } from 'react';
import { apiFetch, type BlogPostRow } from '@/lib/api';
import { loadScript } from '@/lib/loadScript';
import {
  blogGridCardHtml,
  collectTopics,
  formatCategory,
  hasCat,
  sortPosts,
  spotlightCardHtml,
} from '@/lib/blogUtils';

export function BlogPage() {
  const [activeTopic, setActiveTopic] = useState('all');
  const [spotlightReady, setSpotlightReady] = useState(false);

  const { data: rows } = useQuery({
    queryKey: ['blog-posts'],
    queryFn: () => apiFetch<BlogPostRow[]>('/api/blog-posts.php'),
  });

  const posts = Array.isArray(rows) ? rows : [];

  useEffect(() => {
    document.body.classList.add('blog-page');
    return () => document.body.classList.remove('blog-page');
  }, []);

  useEffect(() => {
    loadScript('/js/spotlight-track.js')
      .then(() => setSpotlightReady(true))
      .catch(() => setSpotlightReady(false));
  }, []);

  useLayoutEffect(() => {
    if (!spotlightReady) return;

    const trackEl = document.querySelector('.blog-spotlight__track');
    const prevBtn = document.querySelector('.blog-spotlight__btn--prev');
    const nextBtn = document.querySelector('.blog-spotlight__btn--next');
    const gridEl = document.querySelector('.blog-grid');
    const pillsEl = document.querySelector('.blog-topic-pills');
    const filtersEl = document.querySelector('.blog-all-blogs__filters');

    const topics = collectTopics(posts);
    if (pillsEl) {
      pillsEl.innerHTML = '';
      topics.slice(0, 6).forEach((topic) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `blog-topic-pill${activeTopic === topic ? ' is-active' : ''}`;
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', activeTopic === topic ? 'true' : 'false');
        btn.textContent = topic === 'all' ? 'Blog' : formatCategory(topic);
        btn.addEventListener('click', () => setActiveTopic(topic));
        pillsEl.appendChild(btn);
      });
    }

    if (filtersEl) {
      filtersEl.innerHTML = '';
      topics.forEach((topic) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `blog-all-blogs__pill${activeTopic === topic ? ' is-active' : ''}`;
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', activeTopic === topic ? 'true' : 'false');
        btn.textContent = topic === 'all' ? 'All' : formatCategory(topic);
        btn.addEventListener('click', () => setActiveTopic(topic));
        filtersEl.appendChild(btn);
      });
    }

    const filtered = sortPosts(posts).filter((p) => hasCat(p, activeTopic));
    const sorted = filtered.length ? filtered : sortPosts(posts);

    if (!posts.length) {
      if (trackEl) {
        trackEl.innerHTML =
          '<p class="blog-cat__empty" style="padding:24px;">No posts yet. Add one in admin under <strong>Blog posts</strong>.</p>';
      }
      if (gridEl) gridEl.innerHTML = '';
      if (prevBtn) (prevBtn as HTMLButtonElement).disabled = true;
      if (nextBtn) (nextBtn as HTMLButtonElement).disabled = true;
      return;
    }

    if (trackEl) {
      trackEl.innerHTML = sorted.slice(0, 7).map((p) => spotlightCardHtml(p)).join('');
    }
    if (trackEl && prevBtn && nextBtn && window.kamaanSetupSpotlightTrack) {
      window.kamaanSetupSpotlightTrack(trackEl, prevBtn, nextBtn);
    }

    if (gridEl) {
      const rest = sorted.slice(1);
      gridEl.innerHTML = '';
      rest.forEach((p) => {
        const art = document.createElement('article');
        art.className = 'blog-card';
        art.innerHTML = blogGridCardHtml(p);
        gridEl.appendChild(art);
      });
    }
  }, [posts, activeTopic, spotlightReady]);

  return (
    <>
      <Helmet>
        <title>Blog — Kamaan</title>
      </Helmet>
      <main className="blog-main">
        <div className="blog-hero">
          <div className="blog-hero__intro">
            <div className="blog-topic-pills" role="tablist" aria-label="Blog topics" />
            <h1 className="blog-hero__title">Insights &amp; Trends &mdash; The Future of Communications</h1>
          </div>

          <div className="blog-spotlight">
            <div className="blog-spotlight__viewport">
              <div className="blog-spotlight__track" />
            </div>
            <div className="blog-spotlight__controls">
              <button className="blog-spotlight__btn blog-spotlight__btn--prev" type="button" aria-label="Previous article">
                ←
              </button>
              <button className="blog-spotlight__btn blog-spotlight__btn--next" type="button" aria-label="Next article">
                →
              </button>
            </div>
          </div>
        </div>

        <section className="blog-all-blogs" aria-label="All blog posts">
          <h2 className="blog-section-title">Stay Ahead of Competition with Kamaan</h2>
          <div className="blog-all-blogs__filter-wrap">
            <p className="blog-all-blogs__filter-label">Filter</p>
            <div className="blog-all-blogs__filters" role="tablist" aria-label="Filter all blog posts" />
          </div>
          <div className="blog-grid" />
        </section>
      </main>
    </>
  );
}
