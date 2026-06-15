import '../../../css/blog.css';
import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, type BlogPostRow } from '@/lib/api';
import { loadScript } from '@/lib/loadScript';
import {
  collectTopics,
  excerptOf,
  formatCategory,
  formatDate,
  formatDateLong,
  hasCat,
  postPath,
  readingTimeLabel,
  sortPosts,
} from '@/lib/blogUtils';


declare global {
  interface Window {
    kamaanSetupSpotlightTrack?: (
      track: Element,
      prev: Element | null,
      next: Element | null,
      opts?: { horizontalFlow?: boolean; enableHoverAutoAdvance?: boolean }
    ) => void;
  }
}

const SPOTLIGHT_INDEX_EV = 'kamaan-spotlight-index';

type SpotlightTrackElement = HTMLDivElement & {
  _kamaanSpotlightStep?: (dir: number) => void;
};

function BlogSpotlightCard({ post }: { post: BlogPostRow }) {
  const list = Array.isArray(post.categories_list) ? post.categories_list : [];
  const topCategory = list.length ? formatCategory(String(list[0])) : 'Blog';
  const extraCats = Math.max(0, list.length - 1);
  const tagLabel = extraCats ? `${topCategory} +${extraCats}` : topCategory;
  const dateLong = formatDateLong(post.published_at);
  const timePart = readingTimeLabel(post);
  const href = postPath(String(post.slug || ''));
  const title = String(post.title || 'Blog post').trim() || 'Blog post';
  const excerpt = excerptOf(post);

  return (
    <Link to={href} className="blog-spotlight-card">
      <div className="blog-spotlight-card__media">
        <img
          src={post.image_url || ''}
          alt={title}
          width={1400}
          height={860}
          loading="lazy"
          decoding="async"
        />
      </div>
      <div className="blog-spotlight-card__body">
        <div className="blog-spotlight-card__head">
          <span className="blog-spotlight-card__tag">{tagLabel}</span>
        </div>
        <h2 className="blog-spotlight-card__title">{post.title || ''}</h2>
        {excerpt ? <p className="blog-spotlight-card__excerpt">{excerpt}</p> : null}
        <span className="blog-spotlight-card__dot" aria-hidden />
        <div className="blog-spotlight-card__footer-meta">
          {timePart ? <span className="blog-spotlight-card__read">{timePart}</span> : null}
          {dateLong ? <span className="blog-spotlight-card__date">{dateLong}</span> : null}
        </div>
      </div>
    </Link>
  );
}

function BlogGridCard({ post }: { post: BlogPostRow }) {
  const ex = excerptOf(post);
  const tags = Array.isArray(post.categories_list) ? post.categories_list : [];
  const tag = tags.length ? formatCategory(String(tags[0])) : 'Blog';
  const time = readingTimeLabel(post) || '5 min';
  const date = formatDate(post.published_at);
  const href = postPath(String(post.slug || ''));
  const title = String(post.title || 'Blog post').trim() || 'Blog post';

  return (
    <article className="blog-card">
      <Link to={href} className="blog-card__link">
        <div className="blog-card__media">
          <img src={post.image_url || ''} alt={title} width={800} height={500} loading="lazy" decoding="async" />
        </div>
        <div className="blog-card__body">
          <div className="blog-card__meta">
            <span className="blog-card__tag">{tag}</span>
            <span className="blog-card__count">+1</span>
          </div>
          <h3 className="blog-card__title">{post.title || ''}</h3>
          {ex ? <p className="blog-card__excerpt">{ex}</p> : null}
          <div className="blog-card__footer">
            <div className="blog-card__time">{time}</div>
            {date ? <div className="blog-card__date">{date}</div> : null}
          </div>
        </div>
      </Link>
    </article>
  );
}

export function BlogPage() {
  const [activeTopic, setActiveTopic] = useState('all');
  const [spotlightReady, setSpotlightReady] = useState(false);
  const [spotNav, setSpotNav] = useState({ index: 0, total: 1 });
  const skipFilterScroll = useRef(true);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const { data: rows, isPending } = useQuery({
    queryKey: ['blog-posts'],
    queryFn: () => apiFetch<BlogPostRow[]>('/api/blog-posts.php'),
  });

  const posts = Array.isArray(rows) ? rows : [];

  const topics = useMemo(() => collectTopics(posts), [posts]);
  const topicSet = useMemo(() => new Set(topics), [topics]);

  const sortedPosts = useMemo(() => {
    const filtered = sortPosts(posts).filter((p) => hasCat(p, activeTopic));
    return filtered.length ? filtered : sortPosts(posts);
  }, [posts, activeTopic]);

  const spotlightPosts = useMemo(() => sortedPosts.slice(0, 7), [sortedPosts]);
  const gridPosts = useMemo(() => sortedPosts.slice(1), [sortedPosts]);
  const spotlightKey = useMemo(() => spotlightPosts.map((p) => String(p.slug || '')).join('|'), [spotlightPosts]);

  const heroBlogActive = activeTopic === 'all' || (activeTopic !== 'events' && activeTopic !== 'news');
  const heroEventsActive = activeTopic === 'events';
  const heroNewsActive = activeTopic === 'news';

  useEffect(() => {
    document.body.classList.add('blog-page');
    return () => document.body.classList.remove('blog-page');
  }, []);

  useEffect(() => {
    loadScript('/js/spotlight-track.js?v=5')
      .then(() => setSpotlightReady(true))
      .catch(() => setSpotlightReady(false));
  }, []);

  useEffect(() => {
    if (skipFilterScroll.current) {
      skipFilterScroll.current = false;
      return;
    }
    document.getElementById('all-blogs')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeTopic]);

  /** Sync arrow disabled state from spotlight script (script cannot rely on native onclick on React buttons). */
  useEffect(() => {
    const tr = trackRef.current;
    if (!tr || !spotlightReady) return;
    const onIdx = (ev: Event) => {
      const ce = ev as CustomEvent<{ index: number; total: number }>;
      const d = ce.detail;
      if (!d || typeof d.index !== 'number') return;
      setSpotNav({ index: d.index, total: typeof d.total === 'number' && d.total > 0 ? d.total : 1 });
    };
    tr.addEventListener(SPOTLIGHT_INDEX_EV, onIdx as EventListener);
    return () => tr.removeEventListener(SPOTLIGHT_INDEX_EV, onIdx as EventListener);
  }, [spotlightReady, isPending, posts.length, spotlightKey, activeTopic]);

  useEffect(() => {
    if (!spotlightReady || isPending || !posts.length) return;
    const track = trackRef.current;
    if (!track || !window.kamaanSetupSpotlightTrack) return;

    let id1 = 0;
    let id2 = 0;
    id1 = requestAnimationFrame(() => {
      id2 = requestAnimationFrame(() => {
        /* Pass null for prev/next: React owns button clicks via _kamaanSpotlightStep on the track. */
        window.kamaanSetupSpotlightTrack?.(track, null, null, {
          /* Blog: snap + wheel lerp. Case study passes horizontalFlow: true for free-scroll gallery. */
          horizontalFlow: false,
          enableHoverAutoAdvance: true,
        });
      });
    });

    return () => {
      cancelAnimationFrame(id1);
      cancelAnimationFrame(id2);
    };
  }, [spotlightReady, isPending, posts.length, spotlightKey, activeTopic]);

  const showSpotlight = !isPending && posts.length > 0;
  const showEmpty = !isPending && !posts.length;

  const setTopicIfPresent = (key: string) => {
    if (topicSet.has(key)) setActiveTopic(key);
    else setActiveTopic('all');
  };

  return (
    <>
      <Helmet>
        <title>Blog · Kamaan</title>
      </Helmet>
      <main className="blog-main">
        <div className="blog-hero">
          <div className="blog-hero__intro">
            <nav className="blog-hero-nav" aria-label="Blog sections">
              <div className="blog-hero-nav__rail">
                <button
                  type="button"
                  className={`blog-hero-nav__item${heroBlogActive ? ' is-active' : ''}`}
                  aria-current={heroBlogActive ? 'page' : undefined}
                  onClick={() => setActiveTopic('all')}
                >
                  Blog
                </button>
                <button
                  type="button"
                  className={`blog-hero-nav__item${heroEventsActive ? ' is-active' : ''}`}
                  aria-current={heroEventsActive ? 'page' : undefined}
                  onClick={() => setTopicIfPresent('events')}
                >
                  Events
                </button>
                <Link to="/works" className="blog-hero-nav__item blog-hero-nav__link">
                  Case studies
                </Link>
                <button
                  type="button"
                  className={`blog-hero-nav__item${heroNewsActive ? ' is-active' : ''}`}
                  aria-current={heroNewsActive ? 'page' : undefined}
                  onClick={() => setTopicIfPresent('news')}
                >
                  News
                </button>
              </div>
            </nav>
            <h1 className="blog-hero__title">Insights &amp; Trends &mdash; The Future of Communications</h1>
          </div>

          <div
            className="blog-spotlight"
            aria-busy={isPending ? 'true' : 'false'}
            aria-label="Featured articles"
          >
            {isPending ? (
              <div className="blog-spotlight__viewport blog-spotlight__viewport--skeleton" aria-hidden>
                <div className="blog-spotlight-skeleton">
                  <div className="blog-spotlight-skeleton__shine" />
                </div>
              </div>
            ) : showEmpty ? (
              <div className="blog-spotlight__viewport">
                <p className="blog-cat__empty blog-cat__empty--hero">
                  No posts yet. Add one in admin under <strong>Blog posts</strong>.
                </p>
              </div>
            ) : (
              <>
                <div className="blog-spotlight__viewport">
                  <div ref={trackRef} className="blog-spotlight__track" data-spotlight-align="start">
                    {spotlightPosts.map((p) => (
                      <BlogSpotlightCard key={p.slug} post={p} />
                    ))}
                  </div>
                </div>
                <div className="blog-spotlight__controls">
                  <button
                    className="blog-spotlight__btn blog-spotlight__btn--prev"
                    type="button"
                    aria-label="Previous article"
                    disabled={spotNav.index <= 0}
                    onClick={() => (trackRef.current as SpotlightTrackElement | null)?._kamaanSpotlightStep?.(-1)}
                  >
                    ←
                  </button>
                  <button
                    className="blog-spotlight__btn blog-spotlight__btn--next"
                    type="button"
                    aria-label="Next article"
                    disabled={spotNav.index >= spotNav.total - 1}
                    onClick={() => (trackRef.current as SpotlightTrackElement | null)?._kamaanSpotlightStep?.(1)}
                  >
                    →
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        <section id="all-blogs" className="blog-all-blogs" aria-label="All blog posts">
          <h2 className="blog-section-title">Stay Ahead of Competition with Kamaan</h2>
          <div className="blog-all-blogs__filter-wrap">
            <p className="blog-all-blogs__filter-label">Filter</p>
            <div className="blog-all-blogs__filters" role="tablist" aria-label="Filter all blog posts">
              {topics.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  className={`blog-all-blogs__pill${activeTopic === topic ? ' is-active' : ''}`}
                  role="tab"
                  aria-selected={activeTopic === topic}
                  onClick={() => setActiveTopic(topic)}
                >
                  {topic === 'all' ? 'All' : formatCategory(topic)}
                </button>
              ))}
            </div>
          </div>
          <div className="blog-grid">
            {gridPosts.map((p) => (
              <BlogGridCard key={p.slug} post={p} />
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
