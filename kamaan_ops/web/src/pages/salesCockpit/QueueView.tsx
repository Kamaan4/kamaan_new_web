import React, { useEffect, useMemo, useState } from 'react';
import type { ProspectRow } from '../../utils/api';
import {
  SERVICES,
  SMART_LISTS,
  STAGES,
  displayName,
  fitColor,
  leadType,
  leadTypeLabel,
  lastSeenText,
  stageLabel,
  suggestion,
  type SmartListId,
} from './logic';
import { Dossier, FollowLine, SourceTags, type Cockpit } from './parts';

const PAGE = 60;

const TODAY_TILES: { id: SmartListId; label: string; hint: string; accent?: boolean }[] = [
  { id: 'due', label: 'Follow-ups due', hint: 'Promised for today' },
  { id: 'overdue', label: 'Overdue', hint: 'Slipping away', accent: true },
  { id: 'hot', label: 'New to call', hint: 'Strong fit, not contacted' },
];

type Props = {
  cockpit: Cockpit;
  search: string;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Whether the selected lead's profile window is showing. */
  profileOpen: boolean;
  onProfileOpen: (open: boolean) => void;
  onStartCalling: () => void;
  onDeleteSource: (sourceId: string) => void;
  onRenameSource: (sourceId: string) => void;
};

export default function QueueView({ cockpit, search, selectedId, onSelect, profileOpen, onProfileOpen, onStartCalling, onDeleteSource, onRenameSource }: Props) {
  const { prospects, sources } = cockpit;
  const [sourceId, setSourceId] = useState('');
  const [list, setList] = useState<SmartListId>('hot');
  const [need, setNeed] = useState('');
  const [limit, setLimit] = useState(PAGE);

  const inSource = useMemo(() => prospects.filter((p) => !sourceId || p.sourceId === sourceId), [prospects, sourceId]);
  const nudge = useMemo(() => suggestion(inSource), [inSource]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const test = SMART_LISTS.find((l) => l.id === list)!.test;
    return inSource
      .filter((p) => {
        // A search looks across every list so a name is never "missing".
        if (q) {
          return [p.name, p.businessName, p.businessType, p.email, p.phone, p.interest, p.location].join(' ').toLowerCase().includes(q);
        }
        return test(p) && (!need || (p.needs ?? []).includes(need));
      })
      .sort((a, b) => b.score - a.score);
  }, [inSource, list, need, search]);

  useEffect(() => setLimit(PAGE), [sourceId, list, need, search]);

  const rows = visible.slice(0, limit);
  const selected: ProspectRow | undefined = visible.find((p) => p.id === selectedId) ?? visible[0];
  const count = (id: SmartListId) => inSource.filter(SMART_LISTS.find((l) => l.id === id)!.test).length;

  // Keyboard: J/K move, Enter opens the profile, Esc closes it, C call, N note,
  // 1-7 set the stage. Letters and numbers are ignored while typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key === 'Escape' && profileOpen) {
        onProfileOpen(false);
        return;
      }
      if (!selected || e.metaKey || e.ctrlKey || e.altKey) return;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
      const key = e.key.toLowerCase();
      const i = visible.findIndex((p) => p.id === selected.id);
      if (key === 'j' && visible[i + 1]) onSelect(visible[i + 1].id);
      else if (key === 'k' && visible[i - 1]) onSelect(visible[i - 1].id);
      else if (key === 'c' && selected.phone) window.location.href = `tel:${selected.phone.replace(/[^\d+]/g, '')}`;
      else if (key === 'enter' && !profileOpen && (!el || el.tagName !== 'BUTTON') && (!el || el.tagName !== 'A')) onProfileOpen(true);
      else if (key === 'n') {
        e.preventDefault();
        if (!profileOpen) onProfileOpen(true);
        // The note box only exists once the profile window has rendered.
        window.setTimeout(() => document.getElementById('sc-note')?.focus(), 0);
      } else if (/^[1-7]$/.test(key)) {
        const stage = STAGES[Number(key) - 1];
        if (stage.id !== selected.status) cockpit.patch(selected.id, { status: stage.id });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, selected, onSelect, cockpit, profileOpen, onProfileOpen]);

  const selectedSource = sources.find((s) => s.id === sourceId);

  return (
    <>
      <div className="sc-today">
        {nudge && (
          <section className="sc-hero" aria-label="Suggestion for today">
            <div style={{ flex: '1 1 300px', minWidth: 0 }}>
              <div className="sc-label">Today</div>
              <div className="sc-hero-headline">{nudge.headline}</div>
              <div className="sc-hero-detail">{nudge.detail}</div>
            </div>
            <button type="button" className="sc-hero-cta" onClick={onStartCalling}>Start calling</button>
          </section>
        )}
        {TODAY_TILES.map((t) => (
          <button key={t.id} type="button" className={`sc-tile${list === t.id ? ' is-on' : ''}`} aria-pressed={list === t.id} onClick={() => setList(t.id)}>
            <span className="sc-num" style={t.accent && count(t.id) ? { color: 'var(--sc-orange)' } : undefined}>{count(t.id)}</span>
            <span style={{ fontWeight: 600 }}>{t.label}</span>
            <span className="sc-muted" style={{ fontSize: 12 }}>{t.hint}</span>
          </button>
        ))}
      </div>

      <div className="sc-body">
        <aside className="sc-rail" aria-label="Sources and filters">
          <div className="sc-rail-group">
            <div className="sc-label">Sources</div>
            <button type="button" className={`sc-rail-item${!sourceId ? ' is-on' : ''}`} aria-pressed={!sourceId} onClick={() => setSourceId('')}>
              <span className="sc-dot" aria-hidden="true" style={{ background: '#6a6a6a' }} />
              <span className="grow">All sources</span>
              <span className="sc-count">{prospects.length}</span>
            </button>
            {sources.map((s) => (
              <button key={s.id} type="button" title={s.kind} className={`sc-rail-item${sourceId === s.id ? ' is-on' : ''}`} aria-pressed={sourceId === s.id} onClick={() => setSourceId(sourceId === s.id ? '' : s.id)}>
                <span className="sc-dot" aria-hidden="true" style={{ background: cockpit.sourceInfo(s.id).color }} />
                <span className="grow">{s.name}</span>
                <span className="sc-count">{s.prospectCount}</span>
              </button>
            ))}
            {selectedSource && (
              <div className="sc-chips" style={{ padding: '0 6px' }}>
                <button type="button" className="sc-btn is-small" onClick={() => onRenameSource(selectedSource.id)}>Rename</button>
                <button type="button" className="sc-btn is-small is-stop" onClick={() => onDeleteSource(selectedSource.id)}>Delete source</button>
              </div>
            )}
          </div>

          <div className="sc-rail-group">
            <div className="sc-label">Smart lists</div>
            {SMART_LISTS.map((l) => (
              <button key={l.id} type="button" className={`sc-rail-item${list === l.id ? ' is-on' : ''}`} aria-pressed={list === l.id} onClick={() => setList(l.id)}>
                <span className="grow">{l.label}</span>
                <span className="sc-count">{count(l.id)}</span>
              </button>
            ))}
          </div>

          <div className="sc-rail-group">
            <div className="sc-label">What they need</div>
            <div className="sc-chips" style={{ padding: '0 4px' }}>
              {SERVICES.map((name) => (
                <button key={name} type="button" className={`sc-pill${need === name ? ' is-on' : ''}`} aria-pressed={need === name} onClick={() => setNeed(need === name ? '' : name)}>
                  {name} · {inSource.filter((p) => (p.needs ?? []).includes(name)).length}
                </button>
              ))}
            </div>
          </div>

          <div className="sc-keys">
            <div className="sc-label">Keyboard</div>
            <div><b>J / K</b> move through the list</div>
            <div><b>Enter</b> open profile · <b>Esc</b> close</div>
            <div><b>C</b> call · <b>N</b> note</div>
            <div><b>1 - 7</b> set the stage</div>
          </div>
        </aside>

        <main className="sc-list">
          <div className="sc-list-head">
            <h1>{search.trim() ? `Search: "${search.trim()}"` : SMART_LISTS.find((l) => l.id === list)!.label}</h1>
            <span className="sc-label">{visible.length} shown · sorted by fit</span>
          </div>
          {prospects.length === 0 && <div className="sc-empty">No leads yet. Click "Import source" and pick a prospect list file.</div>}
          {prospects.length > 0 && visible.length === 0 && <div className="sc-empty">Nothing matches these filters.</div>}
          {rows.map((p) => (
            <button key={p.id} type="button" className={`sc-row${selected?.id === p.id ? ' is-on' : ''}`} aria-haspopup="dialog" onClick={() => {
              onSelect(p.id);
              onProfileOpen(true);
            }}>
              <span className="sc-fit">
                <span className="sc-num" style={{ color: fitColor(p.score) }}>{p.score}</span>
                <span className="sc-bar" aria-hidden="true"><span style={{ width: `${p.score}%`, background: fitColor(p.score) }} /></span>
              </span>
              <span className="sc-row-main">
                <span className="sc-row-name">
                  {displayName(p)}
                  <SourceTags p={p} cockpit={cockpit} dotsOnly />
                </span>
                <span className="sc-muted">
                  <span className={`sc-tag is-type is-${leadType(p).toLowerCase()}`}>{leadTypeLabel(p)}</span>{' '}
                  {[leadType(p) !== 'PERSON' && p.businessName ? p.name : '', (leadType(p) !== 'PERSON' && p.businessType) || p.interest].filter(Boolean).join(' · ')}
                </span>
                {!!p.why?.length && <span className="sc-row-why">{p.why.slice(0, 2).join(' · ')}</span>}
                {!!p.needs?.length && (
                  <span className="sc-chips" style={{ marginTop: 4 }}>
                    {p.needs.map((n) => <span key={n} className="sc-tag">{n}</span>)}
                  </span>
                )}
              </span>
              <span className="sc-row-side">
                <span className="stage">{stageLabel(p.status)}</span>
                <span className="sc-dim">{lastSeenText(p)}</span>
                <FollowLine p={p} />
              </span>
            </button>
          ))}
          {visible.length > limit && (
            <button type="button" className="sc-btn" onClick={() => setLimit(limit + PAGE)}>
              Show {Math.min(PAGE, visible.length - limit)} more
            </button>
          )}
        </main>

      </div>

      {selected && profileOpen && (() => {
        const i = visible.findIndex((p) => p.id === selected.id);
        return (
          <Dossier
            p={selected}
            cockpit={cockpit}
            onClose={() => onProfileOpen(false)}
            onPrev={visible[i - 1] ? () => onSelect(visible[i - 1].id) : undefined}
            onNext={visible[i + 1] ? () => onSelect(visible[i + 1].id) : undefined}
            position={`${i + 1} of ${visible.length}`}
          />
        );
      })()}
    </>
  );
}
