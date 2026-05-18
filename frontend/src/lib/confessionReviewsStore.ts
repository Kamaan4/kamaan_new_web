/**
 * Client confessions (Services page marquee) — bundled for SPA so cards always render.
 * Same behavior as repo `js/confession-reviews-store.js` (localStorage + optional API).
 */

export const CONFESSIONS_STORAGE_KEY = 'kamaan_client_confessions_v1';

export type ConfessionVariant = 'red' | 'cream';

export type ConfessionItem = {
  id: string;
  text: string;
  cite: string;
  variant: ConfessionVariant;
};

function getDefaults(): ConfessionItem[] {
  return [
    {
      id: 'def-1',
      text: 'Since launching the new site, bounce dropped and conversions improved significantly. The team blended strategy and execution perfectly.',
      cite: 'Yuri Pereira — Marketing & Growth',
      variant: 'cream',
    },
    {
      id: 'def-2',
      text: 'Their creativity is not just aesthetic — it directly drives business value and momentum for our team.',
      cite: 'Jeff Mziray — CEO, DashQ',
      variant: 'red',
    },
    {
      id: 'def-3',
      text: 'Thoughtful, collaborative, and fast. They translated our direction into a digital experience that actually feels like us.',
      cite: 'Shannon Hill — Sr. Director of Marketing',
      variant: 'cream',
    },
    {
      id: 'def-4',
      text: 'We experienced a surge in client acquisition after launch — their brand and web work finally feels like us.',
      cite: 'Matan Slagter — CEO, Armadillo',
      variant: 'red',
    },
    {
      id: 'def-5',
      text: 'They combine strong design with digital execution — our deck and site finally tell one coherent story.',
      cite: 'Mike Weber — Chief Growth Officer',
      variant: 'cream',
    },
    {
      id: 'def-6',
      text: "The team is epic to work with. Creativity that doesn't just look good — it drives outcomes.",
      cite: 'Jeff Mziray — CEO',
      variant: 'red',
    },
  ];
}

function normalizeItem(raw: unknown): ConfessionItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.text !== 'string' || typeof o.cite !== 'string') return null;
  const v = o.variant === 'red' ? 'red' : 'cream';
  return {
    id: String(o.id ?? ''),
    text: o.text.trim(),
    cite: o.cite.trim(),
    variant: v,
  };
}

export function loadConfessions(): ConfessionItem[] {
  try {
    const raw = localStorage.getItem(CONFESSIONS_STORAGE_KEY);
    if (!raw) return getDefaults().slice();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return getDefaults().slice();
    const out: ConfessionItem[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const n = normalizeItem(parsed[i]);
      if (n && n.text && n.cite) {
        if (!n.id) n.id = `c-${Date.now().toString(36)}-${i}`;
        out.push(n);
      }
    }
    return out.length ? out : getDefaults().slice();
  } catch {
    return getDefaults().slice();
  }
}

function normalizeFromApiRow(row: unknown): ConfessionItem | null {
  if (!row || typeof row !== 'object') return null;
  const o = row as Record<string, unknown>;
  if (typeof o.text !== 'string' || typeof o.cite !== 'string') return null;
  const v = o.variant === 'red' ? 'red' : 'cream';
  return {
    id: String(o.id != null ? o.id : ''),
    text: o.text.trim(),
    cite: o.cite.trim(),
    variant: v,
  };
}

function createCardEl(item: ConfessionItem): HTMLElement {
  const art = document.createElement('article');
  art.className = `services-v2-quote-card ${item.variant === 'red' ? 'is-red' : 'is-cream'}`;
  art.setAttribute('data-confession-id', item.id);
  const q = document.createElement('span');
  q.className = 'services-v2-qmark';
  q.setAttribute('aria-hidden', 'true');
  q.textContent = '\u201c';
  const p = document.createElement('p');
  p.textContent = item.text;
  const cite = document.createElement('cite');
  cite.textContent = item.cite;
  art.appendChild(q);
  art.appendChild(p);
  art.appendChild(cite);
  return art;
}

function renderItemsIntoTrack(track: HTMLElement, items: ConfessionItem[]): void {
  track.innerHTML = '';
  const set1 = document.createElement('div');
  set1.className = 'services-v2-marquee-set';
  const set2 = document.createElement('div');
  set2.className = 'services-v2-marquee-set';
  set2.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < items.length; i++) {
    set1.appendChild(createCardEl(items[i]));
    set2.appendChild(createCardEl(items[i]));
  }
  track.appendChild(set1);
  track.appendChild(set2);
  window.dispatchEvent(new CustomEvent('kamaan:confessions-rendered'));
}

/**
 * Fills `#client-confessions-marquee .services-v2-marquee-track` from GET /api/confessions.php,
 * falling back to localStorage / defaults (same as legacy script).
 */
export function renderConfessionsIntoMarquee(
  marqueeEl: HTMLElement | null,
  apiUrl = '/api/confessions.php'
): void {
  if (!marqueeEl) return;
  const track = marqueeEl.querySelector<HTMLElement>('.services-v2-marquee-track');
  if (!track) return;

  fetch(apiUrl, { credentials: 'same-origin' })
    .then((r) => {
      if (!r.ok) throw new Error('bad status');
      return r.json() as Promise<unknown>;
    })
    .then((data) => {
      if (!Array.isArray(data) || data.length === 0) throw new Error('empty');
      const items: ConfessionItem[] = [];
      for (let j = 0; j < data.length; j++) {
        const n = normalizeFromApiRow(data[j]);
        if (n && n.text && n.cite) {
          if (!n.id) n.id = `c-${j}`;
          items.push(n);
        }
      }
      if (!items.length) throw new Error('no valid rows');
      renderItemsIntoTrack(track, items);
    })
    .catch(() => {
      renderItemsIntoTrack(track, loadConfessions());
    });
}

/** Legacy global used by admin tooling; SPA sets this when the module loads. */
function exposeGlobal(): void {
  window.KamaanConfessions = {
    STORAGE_KEY: CONFESSIONS_STORAGE_KEY,
    getDefaults,
    load: loadConfessions,
    save: (items: ConfessionItem[]) => {
      if (!Array.isArray(items)) return;
      const clean: ConfessionItem[] = [];
      for (let i = 0; i < items.length; i++) {
        const n = normalizeItem(items[i]);
        if (n && n.text && n.cite) {
          if (!n.id) n.id = `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
          clean.push(n);
        }
      }
      localStorage.setItem(CONFESSIONS_STORAGE_KEY, JSON.stringify(clean));
    },
    newId: () => `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    renderIntoMarquee: (el: HTMLElement) => renderConfessionsIntoMarquee(el),
    createCardEl: (item: ConfessionItem) => createCardEl(item) as unknown as HTMLElement,
  };
}

exposeGlobal();
