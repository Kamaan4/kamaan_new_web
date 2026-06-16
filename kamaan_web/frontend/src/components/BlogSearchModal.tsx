import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { BlogPostRow } from '@/lib/api';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import { postPath } from '@/lib/blogUtils';

type Props = {
  open: boolean;
  posts: BlogPostRow[];
  onClose: () => void;
};

export function BlogSearchModal({ open, posts, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setDebounced('');
      return;
    }
    const t = window.setTimeout(() => inputRef.current?.focus(), 50);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(query.trim().toLowerCase()), 150);
    return () => window.clearTimeout(id);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  const results = useMemo(() => {
    if (!debounced) return posts.slice(0, 12);
    return posts.filter((p) => {
      const hay = [
        p.title,
        p.meta_excerpt,
        p.meta_title,
        p.preview_text,
        Array.isArray(p.categories_list) ? p.categories_list.join(' ') : '',
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(debounced);
    });
  }, [posts, debounced]);

  if (!open) return null;

  return (
    <div className="blog-search-modal" role="presentation">
      <button type="button" className="blog-search-modal__backdrop" aria-label="Close search" onClick={onClose} />
      <div className="blog-search-modal__panel" role="dialog" aria-modal="true" aria-label="Search blog posts">
        <div className="blog-search-modal__input-wrap">
          <span className="blog-search-modal__icon" aria-hidden="true">
            ⌕
          </span>
          <input
            ref={inputRef}
            type="search"
            className="blog-search-modal__input"
            placeholder="SEARCH..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
        </div>
        <ul className="blog-search-modal__results">
          {results.length === 0 ? (
            <li className="blog-search-modal__empty">No articles found.</li>
          ) : (
            results.map((post) => {
              const title = String(post.title || 'Blog post').trim() || 'Blog post';
              const coverSrc = resolveMediaUrl(String(post.image_url || ''));
              const href = postPath(String(post.slug || ''));
              return (
                <li key={String(post.slug || post.id)}>
                  <Link to={href} className="blog-search-modal__result" onClick={onClose}>
                    <span className="blog-search-modal__thumb">
                      {coverSrc ? <img src={coverSrc} alt="" width={56} height={40} loading="lazy" /> : null}
                    </span>
                    <span className="blog-search-modal__title">{title}</span>
                  </Link>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}
