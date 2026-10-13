import React, { useMemo, useState } from 'react';
import { OUTCOMES, addDays, callQueue, displayName, fitColor, lastSeenText, outcomeLabel, type CallOutcome } from './logic';
import { FitBig, FollowLine, PhoneIcon, SourceTags, Templates, type Cockpit } from './parts';

/**
 * One lead at a time. The queue is fixed when call mode opens so that logging an
 * outcome (which changes the lead's stage) doesn't reshuffle what comes next.
 */
export default function CallView({ cockpit, onBack }: { cockpit: Cockpit; onBack: () => void }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const queueIds = useMemo(() => callQueue(cockpit.prospects).slice(0, 40).map((p) => p.id), []);
  const [index, setIndex] = useState(0);
  const [done, setDone] = useState<Record<string, CallOutcome | 'SKIPPED'>>({});
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const queue = queueIds.map((id) => cockpit.prospects.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p);
  const p = queue[index];

  const next = () => {
    setNote('');
    setIndex((i) => i + 1);
  };

  const finish = async (outcome: CallOutcome) => {
    if (!p || saving) return;
    const o = OUTCOMES.find((x) => x.id === outcome)!;
    setSaving(true);
    try {
      await cockpit.log(p.id, {
        kind: 'CALL',
        outcome,
        text: note.trim(),
        status: o.status,
        followUpAt: o.followDays === null ? '' : addDays(o.followDays),
      });
      setDone((d) => ({ ...d, [p.id]: outcome }));
      next();
    } finally {
      setSaving(false);
    }
  };

  if (queue.length === 0) {
    return (
      <div className="sc-body">
        <div className="sc-empty" style={{ flex: 1 }}>
          Nobody is waiting for a call right now. Strong business leads and follow-ups that fall due will show up here.
        </div>
      </div>
    );
  }

  if (!p) {
    const reached = Object.values(done).filter((o) => o !== 'SKIPPED' && o !== 'NO_ANSWER').length;
    return (
      <div className="sc-body">
        <div className="sc-panel sc-call" style={{ alignItems: 'flex-start' }}>
          <h2>That's the list done.</h2>
          <p className="sc-muted" style={{ fontSize: 16 }}>
            {Object.values(done).filter((o) => o !== 'SKIPPED').length} calls logged, {reached} conversations,{' '}
            {Object.values(done).filter((o) => o === 'MEETING').length} meetings booked.
          </p>
          <button type="button" className="sc-btn is-white" onClick={onBack}>Back to the queue</button>
        </div>
      </div>
    );
  }

  const business = p.kind === 'BUSINESS';

  return (
    <>
      <div style={{ padding: '16px 24px 0', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
          <h1 style={{ fontSize: 18, fontWeight: 700 }}>Call mode</h1>
          <span className="sc-label">Lead {index + 1} of {queue.length}</span>
        </div>
        <div className="sc-progress" role="img" aria-label={`Lead ${index + 1} of ${queue.length}`}>
          {queue.map((q, i) => <span key={q.id} className={i < index ? 'is-done' : i === index ? 'is-now' : ''} />)}
        </div>
      </div>

      <div className="sc-body">
        <main className="sc-panel sc-call">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 16 }}>
            <div style={{ flex: '1 1 320px', minWidth: 0 }}>
              <div className="sc-chips"><SourceTags p={p} cockpit={cockpit} /></div>
              <h2 style={{ margin: '8px 0 4px' }}>{displayName(p)}</h2>
              <div className="sc-muted" style={{ fontSize: 16 }}>
                {[p.businessName ? p.name : '', p.businessType, p.location].filter(Boolean).join(' · ') || lastSeenText(p)}
              </div>
            </div>
            <FitBig score={p.score} />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
            {p.phone ? (
              <a className="sc-phone" href={`tel:${p.phone.replace(/[^\d+]/g, '')}`}><PhoneIcon size={22} /> {p.phone}</a>
            ) : (
              <span className="sc-btn">No phone number on file</span>
            )}
            <span className={`sc-btn${business ? ' is-good' : ' is-stop'}`} style={{ cursor: 'default' }}>
              {business ? 'Business lead' : 'Not confirmed as a business. Check before calling.'}
            </span>
            <div className="sc-kv">
              <span className="sc-label" style={{ fontSize: 10 }}>Best time to call</span>
              <span style={{ fontWeight: 600 }}>{p.bestTime || 'Not known yet'}</span>
            </div>
            <FollowLine p={p} />
          </div>

          {p.opener && (
            <div className="sc-box" style={{ padding: 18 }}>
              <div className="sc-label is-accent">Say this first</div>
              <p className="sc-say">{p.opener}</p>
            </div>
          )}

          <div className="sc-grid2" style={{ gap: 18 }}>
            {p.ownerNote && <div><div className="sc-label">Who they are</div><p style={{ marginTop: 6, lineHeight: 1.5 }}>{p.ownerNote}</p></div>}
            {p.summary && <div><div className="sc-label">What happened</div><p style={{ marginTop: 6, lineHeight: 1.5 }}>{p.summary}</p></div>}
            {!!p.why?.length && (
              <div>
                <div className="sc-label">Why this score</div>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.6 }}>{p.why.map((w) => <li key={w}>{w}</li>)}</ul>
              </div>
            )}
            {p.watchOut && <div><div className="sc-label">Watch out</div><p style={{ marginTop: 6, lineHeight: 1.5, color: 'var(--sc-soft)' }}>{p.watchOut}</p></div>}
          </div>

          <Templates p={p} cockpit={cockpit} />

          <div className="sc-section" style={{ gap: 10 }}>
            <div className="sc-label">How did it go?</div>
            <label htmlFor="sc-call-note" style={{ position: 'absolute', left: -9999 }}>Call note</label>
            <textarea id="sc-call-note" rows={2} placeholder="Quick note (optional). Saved with the outcome you pick." value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="sc-chips">
              {OUTCOMES.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  disabled={saving}
                  className={`sc-btn${o.tone === 'best' ? ' is-white' : o.tone === 'good' ? ' is-good' : o.tone === 'stop' ? ' is-stop' : ''}`}
                  onClick={() => finish(o.id)}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <div className="sc-dim" style={{ fontSize: 12 }}>
              Picking an outcome moves the lead to the right stage and sets the next follow-up for you.
            </div>
          </div>
        </main>

        <aside className="sc-next" aria-label="Up next">
          {index > 0 && <div className="sc-label" style={{ padding: '0 4px' }}>Done</div>}
          {queue.slice(Math.max(0, index - 3), index).map((q) => (
            <div key={q.id} className="sc-next-item">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{displayName(q)}</div>
                <div className="sc-muted" style={{ fontSize: 13 }}>{done[q.id] === 'SKIPPED' ? 'Skipped' : outcomeLabel(done[q.id] ?? '')}</div>
              </div>
            </div>
          ))}
          <div className="sc-label" style={{ padding: '8px 4px 0' }}>Up next</div>
          {queue.slice(index + 1, index + 5).map((q) => (
            <div key={q.id} className="sc-next-item">
              <span className="sc-num" style={{ color: fitColor(q.score) }}>{q.score}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{displayName(q)}</div>
                <div className="sc-muted" style={{ fontSize: 13 }}><FollowLine p={q} /></div>
              </div>
            </div>
          ))}
          {index + 1 >= queue.length && <div className="sc-dim" style={{ padding: '0 4px' }}>This is the last one.</div>}
          <button
            type="button"
            className="sc-btn"
            style={{ marginTop: 6 }}
            onClick={() => {
              setDone((d) => ({ ...d, [p.id]: 'SKIPPED' }));
              next();
            }}
          >
            Skip this lead
          </button>
        </aside>
      </div>
    </>
  );
}
