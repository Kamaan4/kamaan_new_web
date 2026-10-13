import React, { useEffect, useState } from 'react';
import {
  prospectsApi,
  type LeadSourceRow,
  type ProspectActivityRow,
  type ProspectRow,
  type ProspectStatus,
} from '../../utils/api';
import {
  PRESENCE,
  STAGES,
  TEMPLATES,
  addDays,
  displayName,
  fitColor,
  followState,
  followText,
  initials,
  outcomeLabel,
  template,
  type TemplateKind,
} from './logic';

/** Everything the views need from the page: the data plus the actions that change it. */
export type Cockpit = {
  prospects: ProspectRow[];
  sources: LeadSourceRow[];
  activities: ProspectActivityRow[];
  sourceInfo: (sourceId: string) => { name: string; color: string };
  alsoIn: Map<string, string[]>;
  patch: (id: string, data: Record<string, unknown>) => Promise<void>;
  log: (id: string, data: Record<string, unknown>) => Promise<void>;
  addToContacts: (p: ProspectRow) => Promise<void>;
  remove: (p: ProspectRow) => Promise<void>;
};

export function PhoneIcon({ size = 16 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A15 15 0 013 6a2 2 0 012-2z" />
    </svg>
  );
}

/** Source tags for a prospect, including any other source the same person was found in. */
export function SourceTags({ p, cockpit, dotsOnly }: { p: ProspectRow; cockpit: Cockpit; dotsOnly?: boolean }) {
  const ids = [p.sourceId, ...(cockpit.alsoIn.get(p.id) ?? [])];
  return (
    <>
      {ids.map((id) => {
        const s = cockpit.sourceInfo(id);
        return dotsOnly ? (
          <span key={id} className="sc-dot" role="img" aria-label={s.name} title={s.name} style={{ background: s.color }} />
        ) : (
          <span key={id} className="sc-tag is-outline">
            <span className="sc-dot" aria-hidden="true" style={{ background: s.color, width: 8, height: 8 }} />
            {s.name}
          </span>
        );
      })}
    </>
  );
}

export function FollowLine({ p }: { p: ProspectRow }) {
  return <span className={`sc-follow is-${followState(p)}`}>{followText(p)}</span>;
}

export function FitBig({ score }: { score: number }) {
  return (
    <div className="sc-fit-big">
      <div className="sc-num" style={{ color: fitColor(score) }}>{score}</div>
      <div className="sc-label">Fit</div>
    </div>
  );
}

export function StageButtons({ p, cockpit }: { p: ProspectRow; cockpit: Cockpit }) {
  return (
    <div className="sc-chips">
      {STAGES.map((s) => (
        <button
          key={s.id}
          type="button"
          className={`sc-btn${p.status === s.id ? ' is-on' : ''}`}
          aria-pressed={p.status === s.id}
          onClick={() => p.status !== s.id && cockpit.patch(p.id, { status: s.id as ProspectStatus })}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
}

export function FollowUpPicker({ p, cockpit }: { p: ProspectRow; cockpit: Cockpit }) {
  const set = (followUpAt: string) => cockpit.patch(p.id, { followUpAt });
  return (
    <div className="sc-chips" style={{ alignItems: 'center' }}>
      <button type="button" className="sc-btn is-small" onClick={() => set(addDays(1))}>Tomorrow</button>
      <button type="button" className="sc-btn is-small" onClick={() => set(addDays(3))}>In 3 days</button>
      <button type="button" className="sc-btn is-small" onClick={() => set(addDays(7))}>Next week</button>
      <input
        type="date"
        className="sc-input"
        aria-label="Follow-up date"
        style={{ width: 150, minHeight: 36, padding: '0 8px' }}
        value={p.followUpAt}
        onChange={(e) => set(e.target.value)}
      />
      {p.followUpAt && (
        <button type="button" className="sc-btn is-small" onClick={() => set('')}>Clear</button>
      )}
    </div>
  );
}

/** Starter wording the user can copy or open in their email app. */
export function Templates({ p, cockpit }: { p: ProspectRow; cockpit: Cockpit }) {
  const [open, setOpen] = useState<TemplateKind | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    setOpen(null);
    setCopied(false);
  }, [p.id]);
  const t = open ? template(p, open) : null;

  const copy = async () => {
    if (!t) return;
    try {
      await navigator.clipboard.writeText(t.subject ? `${t.subject}\n\n${t.body}` : t.body);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  const mailto = t ? `mailto:${p.email}?subject=${encodeURIComponent(t.subject)}&body=${encodeURIComponent(t.body)}` : '';

  return (
    <>
      <div className="sc-chips">
        {TEMPLATES.map((x) => (
          <button
            key={x.id}
            type="button"
            className={`sc-btn${open === x.id ? ' is-on' : ''}`}
            aria-expanded={open === x.id}
            onClick={() => {
              setOpen(open === x.id ? null : x.id);
              setCopied(false);
            }}
          >
            {x.label}
          </button>
        ))}
      </div>
      {t && (
        <div className="sc-box">
          {t.subject && <div style={{ fontWeight: 700, marginBottom: 6 }}>{t.subject}</div>}
          <div className="sc-template">{t.body}</div>
          <div className="sc-chips" style={{ marginTop: 10 }}>
            <button type="button" className="sc-btn is-small" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
            {open !== 'voicemail' && p.email && (
              <a
                className="sc-btn is-small"
                href={mailto}
                onClick={() => cockpit.log(p.id, { kind: 'EMAIL', text: `Opened "${t.subject}" in email` })}
              >
                Open in email
              </a>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function historyDay(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function historyText(a: ProspectActivityRow) {
  const lead = a.kind === 'CALL' ? `Called${a.outcome ? `: ${outcomeLabel(a.outcome)}` : ''}` : a.kind === 'EMAIL' ? 'Email' : a.kind === 'STAGE' ? '' : 'Note';
  return [lead, a.text].filter(Boolean).join('. ');
}

/** Dated timeline for one prospect: what was logged here, then what the import knew. */
export function History({ p, cockpit }: { p: ProspectRow; cockpit: Cockpit }) {
  const [items, setItems] = useState<ProspectActivityRow[]>([]);
  // Reload when this prospect gains a new entry anywhere in the cockpit.
  const mine = cockpit.activities.filter((a) => a.prospectId === p.id).length;
  useEffect(() => {
    let live = true;
    prospectsApi
      .activities(p.id)
      .then((rows) => live && setItems(rows))
      .catch(() => live && setItems([]));
    return () => {
      live = false;
    };
  }, [p.id, mine]);

  return (
    <>
      {items.map((a) => (
        <div key={a.id} className="sc-history">
          <time dateTime={a.createdAt}>{historyDay(a.createdAt)}</time>
          <span>{historyText(a)}</span>
        </div>
      ))}
      {p.lastSeen && (
        <div className="sc-history">
          <time dateTime={p.lastSeen}>{historyDay(`${p.lastSeen}T00:00:00`)}</time>
          <span className="sc-muted">Last activity in {cockpit.sourceInfo(p.sourceId).name}</span>
        </div>
      )}
      {p.firstSeen && p.firstSeen !== p.lastSeen && (
        <div className="sc-history">
          <time dateTime={p.firstSeen}>{historyDay(`${p.firstSeen}T00:00:00`)}</time>
          <span className="sc-muted">First seen</span>
        </div>
      )}
    </>
  );
}

export function PresenceGrid({ p }: { p: ProspectRow }) {
  return (
    <div className="sc-grid2">
      {PRESENCE.map(({ key, label }) => {
        const v = p.presence?.[key];
        return (
          <div key={key} className={`sc-presence${v === false ? ' is-missing' : ''}`}>
            <span>{label}</span>
            <b>{v === true ? 'YES' : v === false ? 'MISSING' : 'NOT CHECKED'}</b>
          </div>
        );
      })}
    </div>
  );
}

function Block({ label, accent, children }: { label: string; accent?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <div className={`sc-label${accent ? ' is-accent' : ''}`}>{label}</div>
      {children}
    </div>
  );
}

/** The full profile panel for one prospect. */
export function Dossier({ p, cockpit }: { p: ProspectRow; cockpit: Cockpit }) {
  const [note, setNote] = useState('');
  const [pinned, setPinned] = useState(p.myNotes ?? '');
  useEffect(() => {
    setNote('');
    setPinned(p.myNotes ?? '');
    // Reset the boxes only when a different prospect is opened, not on every save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.id]);

  const dup = cockpit.alsoIn.get(p.id);
  const original = typeof p.details?.originalMessage === 'string' ? p.details.originalMessage : '';
  const saveNote = async () => {
    const text = note.trim();
    if (!text) return;
    await cockpit.log(p.id, { kind: 'NOTE', text });
    setNote('');
  };

  return (
    <aside className="sc-panel sc-dossier" aria-label="Lead profile">
      <div className="sc-dossier-head">
        <div className="sc-logo" aria-hidden="true">{initials(p)}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2>{displayName(p)}</h2>
          <div className="sc-muted">
            {[p.businessName ? p.name : '', p.businessType, p.location].filter(Boolean).join(' · ') || 'No business details yet'}
          </div>
          <div className="sc-chips" style={{ marginTop: 8 }}>
            <SourceTags p={p} cockpit={cockpit} />
          </div>
        </div>
        <FitBig score={p.score} />
      </div>

      {dup && (
        <div className="sc-box" style={{ borderColor: 'var(--sc-orange)', fontSize: 13 }}>
          Also found in {dup.map((id) => cockpit.sourceInfo(id).name).join(', ')}. Same person, so only call once.
        </div>
      )}

      <div className="sc-grid2">
        {p.phone ? (
          <a className="sc-btn is-primary" href={`tel:${p.phone.replace(/[^\d+]/g, '')}`}>
            <PhoneIcon /> {p.phone}
          </a>
        ) : (
          <span className="sc-btn" aria-disabled="true">No phone number</span>
        )}
        <div className="sc-kv">
          <span className="sc-label" style={{ fontSize: 10 }}>Best time to call</span>
          <span style={{ fontWeight: 600 }}>{p.bestTime || 'Not known yet'}</span>
        </div>
      </div>
      {p.email && <div className="sc-muted" style={{ overflowWrap: 'anywhere' }}>{p.email}{p.website ? ` · ${p.website}` : ''}</div>}
      <Templates p={p} cockpit={cockpit} />

      <div className="sc-section">
        {!!p.why?.length && (
          <Block label="Why this score" accent>
            <ul>{p.why.map((w) => <li key={w}>{w}</li>)}</ul>
          </Block>
        )}
        <Block label="Online presence">
          <div style={{ marginTop: 6 }}><PresenceGrid p={p} /></div>
        </Block>
        {!!p.needs?.length && (
          <Block label="What to offer">
            <div className="sc-chips" style={{ marginTop: 6 }}>
              {p.needs.map((n) => <span key={n} className="sc-tag is-white">{n}</span>)}
            </div>
          </Block>
        )}
        {p.ownerNote && <Block label="Who they are"><p>{p.ownerNote}</p></Block>}
        {p.summary && <Block label="What happened"><p>{p.summary}</p></Block>}
        {p.opener && (
          <div className="sc-box">
            <div className="sc-label is-accent">Suggested opener</div>
            <p style={{ marginTop: 4, lineHeight: 1.5 }}>{p.opener}</p>
          </div>
        )}
        {p.watchOut && <Block label="Watch out"><p style={{ color: 'var(--sc-soft)' }}>{p.watchOut}</p></Block>}
        {original && <Block label="Their first message"><p className="sc-muted">{original}</p></Block>}
      </div>

      <div className="sc-section" style={{ gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
          <span className="sc-label">Next follow-up</span>
          <FollowLine p={p} />
        </div>
        <FollowUpPicker p={p} cockpit={cockpit} />
        <div className="sc-label" style={{ marginTop: 6 }}>History</div>
        <History p={p} cockpit={cockpit} />
      </div>

      <div className="sc-section" style={{ gap: 8 }}>
        <div className="sc-label">Move to</div>
        <StageButtons p={p} cockpit={cockpit} />
        <label className="sc-label" htmlFor="sc-note" style={{ marginTop: 6 }}>Add a note</label>
        <textarea id="sc-note" rows={2} placeholder="What happened? Saved to this lead's history." value={note} onChange={(e) => setNote(e.target.value)} />
        <div><button type="button" className="sc-btn is-small" disabled={!note.trim()} onClick={saveNote}>Save note</button></div>
        <label className="sc-label" htmlFor="sc-pinned" style={{ marginTop: 6 }}>Pinned note</label>
        <textarea
          id="sc-pinned"
          rows={2}
          placeholder="Something to always remember about this lead. Saved when you click away."
          value={pinned}
          onChange={(e) => setPinned(e.target.value)}
          onBlur={() => pinned !== (p.myNotes ?? '') && cockpit.patch(p.id, { myNotes: pinned })}
        />
        <div className="sc-chips" style={{ justifyContent: 'space-between', marginTop: 6 }}>
          <button type="button" className="sc-btn is-small" disabled={!!p.contactId || !p.email} onClick={() => cockpit.addToContacts(p)}>
            {p.contactId ? 'In Contacts' : 'Add to contacts'}
          </button>
          <button type="button" className="sc-btn is-small is-stop" onClick={() => cockpit.remove(p)}>Remove lead</button>
        </div>
      </div>
    </aside>
  );
}
