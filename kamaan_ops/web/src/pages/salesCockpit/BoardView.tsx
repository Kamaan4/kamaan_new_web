import React from 'react';
import type { ProspectRow, ProspectStatus } from '../../utils/api';
import { STAGES, displayName, fitColor, followState } from './logic';
import { FollowLine, SourceTags, type Cockpit } from './parts';

const COLUMNS: { id: ProspectStatus; hint: string; color: string }[] = [
  { id: 'NEW', hint: 'Strongest businesses not contacted yet.', color: '#9a9a9a' },
  { id: 'CONTACTED', hint: 'Reached out, waiting to hear back.', color: '#ffffff' },
  { id: 'INTERESTED', hint: 'They want to hear more.', color: '#d4d4d4' },
  { id: 'MEETING', hint: 'A call or visit is booked.', color: '#ff6a3d' },
  { id: 'WON', hint: 'Became a client.', color: '#ff6a3d' },
];

/** New has hundreds of leads, so the board only shows the top of it. */
const NEW_LIMIT = 15;

export default function BoardView({ cockpit, onOpen }: { cockpit: Cockpit; onOpen: (id: string) => void }) {
  const byStage = (id: ProspectStatus): ProspectRow[] => {
    const rows = cockpit.prospects
      .filter((p) => p.status === id && (id !== 'NEW' || p.kind === 'BUSINESS'))
      .sort((a, b) => {
        // Overdue follow-ups rise to the top of their column.
        const late = (p: ProspectRow) => (followState(p) === 'overdue' ? 0 : 1);
        return late(a) - late(b) || b.score - a.score;
      });
    return rows;
  };

  return (
    <div className="sc-board-wrap">
      <div className="sc-board">
        {COLUMNS.map((col) => {
          const all = byStage(col.id);
          const cards = col.id === 'NEW' ? all.slice(0, NEW_LIMIT) : all;
          return (
            <section key={col.id} className="sc-col" style={{ borderTopColor: col.color }} aria-label={STAGES.find((s) => s.id === col.id)!.label}>
              <div className="sc-col-head">
                <h2>{STAGES.find((s) => s.id === col.id)!.label}</h2>
                <span className="sc-count">{all.length}</span>
              </div>
              <div className="sc-dim" style={{ fontSize: 12, minHeight: 32 }}>{col.hint}</div>
              {cards.map((p) => (
                <article key={p.id} className="sc-card">
                  <button type="button" className="sc-card-open" onClick={() => onOpen(p.id)}>
                    <span className="sc-num" style={{ color: fitColor(p.score) }}>{p.score}</span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block', fontWeight: 600 }}>{displayName(p)}</span>
                      <span className="sc-muted" style={{ fontSize: 13 }}>{p.businessName ? p.name : p.interest}</span>
                    </span>
                    <SourceTags p={p} cockpit={cockpit} dotsOnly />
                  </button>
                  <div style={{ fontSize: 13 }}><FollowLine p={p} /></div>
                  <select aria-label={`Stage for ${displayName(p)}`} value={p.status} onChange={(e) => cockpit.patch(p.id, { status: e.target.value })}>
                    {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                </article>
              ))}
              {all.length > cards.length && (
                <div className="sc-dim" style={{ fontSize: 12 }}>+ {all.length - cards.length} more in the Queue</div>
              )}
              {all.length === 0 && <div className="sc-dim" style={{ fontSize: 13 }}>Nothing here yet.</div>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
