import '@/css/blog.css';
import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BlogSearchModal } from '@/components/BlogSearchModal';
import { apiFetch, type BlogPostRow } from '@/lib/api';
import { BLOG_FILTER_PILLS } from '@/lib/blogCategories';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import { setupSpotlightTrack } from '@/motion/spotlightTrack';
import {
  excerptOf,
  formatCategory,
  formatDateLong,
  hasCat,
  postPath,
  readingTimeLabel,
  sortPosts,
} from '@/lib/blogUtils';


const SPOTLIGHT_INDEX_EV = 'kamaan-spotlight-index';

type SpotlightTrackElement = HTMLDivElement & {
  _kamaanSpotlightStep?: (dir: number) => void;
  _kamaanAutoAdvanceTimer?: number;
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
  const coverSrc = resolveMediaUrl(String(post.image_url || ''));

  return (
    <Link to={href} className="blog-spotlight-card">
      <div className="blog-spotlight-card__media">
        {coverSrc ? (
          <img
            src={coverSrc}
          alt={title}
          width={1400}
          height={860}
          loading="lazy"
          decoding="async"
        />
        ) : null}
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
  const extraCats = Math.max(0, tags.length - 1);
  const time = readingTimeLabel(post) || '5 min';
  const date = formatDateLong(post.published_at);
  const href = postPath(String(post.slug || ''));
  const title = String(post.title || 'Blog post').trim() || 'Blog post';
  const coverSrc = resolveMediaUrl(String(post.image_url || ''));

  return (
    <article className="blog-card">
      <Link to={href} className="blog-card__link">
        <div className="blog-card__media">
          {coverSrc ? (
            <img src={coverSrc} alt={title} width={800} height={500} loading="lazy" decoding="async" />
          ) : null}
        </div>
        <div className="blog-card__body">
          <div className="blog-card__meta">
            <span className="blog-card__tag">{tag}</span>
            {extraCats > 0 ? <span className="blog-card__count">+{extraCats}</span> : null}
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
  const [searchOpen, setSearchOpen] = useState(false);
  const [spotNav, setSpotNav] = useState({ index: 0, total: 1 });
  const skipFilterScroll = useRef(true);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const { data: rows, isPending } = useQuery({
    queryKey: ['blog-posts'],
    queryFn: () => apiFetch<BlogPostRow[]>('/api/blog-posts.php'),
  });

  const posts = Array.isArray(rows) ? rows : [];

  const hasEvents = useMemo(
    () => posts.some((p) => hasCat(p, 'events')),
    [posts],
  );
  const hasNews = useMemo(() => posts.some((p) => hasCat(p, 'news')), [posts]);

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
    const tr = trackRef.current;
    if (!tr || isPending || !posts.length) return;
    const onIdx = (ev: Event) => {
      const ce = ev as CustomEvent<{ index: number; total: number }>;
      const d = ce.detail;
      if (!d || typeof d.index !== 'number') return;
      setSpotNav({ index: d.index, total: typeof d.total === 'number' && d.total > 0 ? d.total : 1 });
    };
    tr.addEventListener(SPOTLIGHT_INDEX_EV, onIdx as EventListener);
    return () => tr.removeEventListener(SPOTLIGHT_INDEX_EV, onIdx as EventListener);
  }, [isPending, posts.length, spotlightKey, activeTopic]);

  useEffect(() => {
    if (skipFilterScroll.current) {
      skipFilterScroll.current = false;
      return;
    }
    document.getElementById('all-blogs')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeTopic]);

  useEffect(() => {
    if (isPending || !posts.length) return;
    const track = trackRef.current;
    if (!track) return;

    let id1 = 0;
    let id2 = 0;
    id1 = requestAnimationFrame(() => {
      id2 = requestAnimationFrame(() => {
        /* Pass null for prev/next: React owns button clicks via _kamaanSpotlightStep on the track. */
        setupSpotlightTrack(track, null, null, {
          horizontalFlow: false,
          enableHoverAutoAdvance: false,
          disableDrag: true,
          disableWheel: true,
          autoAdvanceIntervalMs: 4000,
          autoAdvanceLoop: true,
          pauseAutoAdvanceOnHover: true,
        });
      });
    });

    return () => {
      cancelAnimationFrame(id1);
      cancelAnimationFrame(id2);
      const el = trackRef.current as SpotlightTrackElement | null;
      if (el?._kamaanAutoAdvanceTimer) {
        window.clearInterval(el._kamaanAutoAdvanceTimer);
        el._kamaanAutoAdvanceTimer = 0;
      }
    };
  }, [isPending, posts.length, spotlightKey, activeTopic]);

  const showSpotlight = !isPending && posts.length > 0;
  const showEmpty = !isPending && !posts.length;

  const setTopicIfPresent = (key: string) => {
    if (key === 'events' && !hasEvents) {
      setActiveTopic('all');
      return;
    }
    if (key === 'news' && !hasNews) {
      setActiveTopic('all');
      return;
    }
    setActiveTopic(key);
  };

  return (
    <>
      <Helmet>
        <title>Blog · Kamaan</title>
      </Helmet>
      <main className={`blog-main${isPending ? ' blog-main--loading' : ''}`}>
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
              <>
                <div className="blog-spotlight__viewport blog-spotlight__viewport--skeleton" aria-hidden>
                  <div className="blog-spotlight-skeleton">
                    <div className="blog-spotlight-skeleton__shine" />
                  </div>
                </div>
                <div className="blog-spotlight__controls blog-spotlight__controls--skeleton" aria-hidden>
                  <span className="blog-spotlight__btn-skeleton" />
                  <span className="blog-spotlight__btn-skeleton" />
                </div>
              </>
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

        {isPending ? null : (
          <section id="all-blogs" className="blog-all-blogs" aria-label="All blog posts">
            <h2 className="blog-section-title">Stay Ahead of Competition with Kamaan</h2>
            <div className="blog-all-blogs__filter-wrap">
              <div className="blog-all-blogs__filter-main">
                <p className="blog-all-blogs__filter-label">Filter</p>
                <div className="blog-all-blogs__filters" role="tablist" aria-label="Filter all blog posts">
                  {BLOG_FILTER_PILLS.map((pill) => (
                    <button
                      key={pill.key}
                      type="button"
                      className={`blog-all-blogs__pill${activeTopic === pill.key ? ' is-active' : ''}`}
                      role="tab"
                      aria-selected={activeTopic === pill.key}
                      onClick={() => setActiveTopic(pill.key)}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                className="blog-all-blogs__search-btn"
                aria-label="Search blog posts"
                onClick={() => setSearchOpen(true)}
              >
                ⌕
              </button>
            </div>
            <div className="blog-grid">
              {gridPosts.map((p) => (
                <BlogGridCard key={p.slug} post={p} />
              ))}
            </div>
          </section>
        )}
      </main>
      <BlogSearchModal open={searchOpen} posts={posts} onClose={() => setSearchOpen(false)} />
    </>
  );
}
