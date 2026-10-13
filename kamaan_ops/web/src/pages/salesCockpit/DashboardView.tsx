import React from 'react';
import type { ProspectStatus } from '../../utils/api';
import { SERVICES, SMART_LISTS, dayStr, inWeek, weekStart } from './logic';
import type { Cockpit } from './parts';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** A lead counts toward a funnel step once it has reached that stage or gone past it. */
const REACHED: Record<string, ProspectStatus[]> = {
  Contacted: ['CONTACTED', 'INTERESTED', 'MEETING', 'WON', 'NOT_INTERESTED'],
  Interested: ['INTERESTED', 'MEETING', 'WON'],
  Meeting: ['MEETING', 'WON'],
  Won: ['WON'],
};

function HBar({ name, n, max }: { name: string; n: number; max: number }) {
  return (
    <div className="sc-hbar">
      <span className="name">{name}</span>
      <span className="track" aria-hidden="true"><span style={{ width: `${max ? Math.round((n / max) * 100) : 0}%` }} /></span>
      <span className="n">{n}</span>
    </div>
  );
}

export default function DashboardView({ cockpit, onOpenFollowUps }: { cockpit: Cockpit; onOpenFollowUps: () => void }) {
  const { prospects, sources, activities } = cockpit;
  const week = activities.filter(inWeek);
  const calls = week.filter((a) => a.kind === 'CALL');
  const conversations = calls.filter((a) => a.outcome && a.outcome !== 'NO_ANSWER');
  const meetings = calls.filter((a) => a.outcome === 'MEETING');
  const count = (statuses: ProspectStatus[], sourceId?: string) =>
    prospects.filter((p) => statuses.includes(p.status) && (!sourceId || p.sourceId === sourceId)).length;

  const businesses = prospects.filter((p) => p.kind === 'BUSINESS');
  const funnel = [
    { name: 'Businesses', n: businesses.length },
    ...Object.entries(REACHED).map(([name, statuses]) => ({ name, n: count(statuses) })),
  ];
  // Bars are sized against "Contacted" so the later steps stay visible next to a large lead pool.
  const funnelMax = Math.max(1, funnel[1].n);

  const start = weekStart();
  const today = dayStr();
  const days = DAY_NAMES.map((name, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const key = dayStr(d);
    return { name, key, n: calls.filter((a) => dayStr(new Date(a.createdAt)) === key).length };
  });
  const dayMax = Math.max(1, ...days.map((d) => d.n));

  const due = prospects.filter(SMART_LISTS.find((l) => l.id === 'due')!.test).length;
  const overdue = prospects.filter(SMART_LISTS.find((l) => l.id === 'overdue')!.test).length;
  const needs = SERVICES.map((name) => ({ name, n: prospects.filter((p) => (p.needs ?? []).includes(name)).length }));
  const needMax = Math.max(1, ...needs.map((x) => x.n));

  return (
    <>
      <div style={{ padding: '18px 24px 0' }}>
        <h1 style={{ fontSize: 22, fontWeight: 700 }}>How the outreach is going</h1>
        <div className="sc-muted" style={{ marginTop: 2 }}>This week so far. Calls and outcomes are counted from what you log in call mode.</div>
      </div>

      <div className="sc-dash-tiles">
        <div className="sc-panel sc-stat is-hero">
          <div style={{ fontSize: 16, fontWeight: 700 }}>Meetings booked</div>
          <div className="sc-num">{meetings.length}</div>
          <div style={{ fontSize: 15, fontWeight: 600 }}>this week</div>
        </div>
        <div className="sc-panel sc-stat">
          <div style={{ fontWeight: 600 }}>Calls made</div>
          <div className="sc-num">{calls.length}</div>
          <div className="sc-muted">this week</div>
        </div>
        <div className="sc-panel sc-stat">
          <div style={{ fontWeight: 600 }}>Real conversations</div>
          <div className="sc-num">{conversations.length}</div>
          <div className="sc-muted">calls that got through</div>
        </div>
        <div className="sc-panel sc-stat">
          <div style={{ fontWeight: 600 }}>Clients won</div>
          <div className="sc-num">{count(['WON'])}</div>
          <div className="sc-muted">all time</div>
        </div>
      </div>

      <div className="sc-dash-row">
        <section className="sc-panel sc-chart" style={{ flex: '1 1 420px' }}>
          <h2>From lead to client</h2>
          <div className="sc-hbar">
            <span className="name">{funnel[0].name}</span>
            <span className="sc-muted" style={{ flex: 1 }}>in your lists</span>
            <span className="n">{funnel[0].n}</span>
          </div>
          {funnel.slice(1).map((f) => <HBar key={f.name} name={f.name} n={f.n} max={funnelMax} />)}
        </section>

        <section className="sc-panel sc-chart" style={{ flex: '1 1 360px' }}>
          <h2>Calls per day</h2>
          <div className="sc-days" role="img" aria-label={`Calls per day this week: ${days.map((d) => `${d.name} ${d.n}`).join(', ')}`}>
            {days.map((d) => (
              <div key={d.key} className={`sc-day${d.key === today ? ' is-today' : ''}`}>
                <span style={{ fontWeight: 600 }}>{d.n}</span>
                <i style={{ height: `${Math.round((d.n / dayMax) * 120)}px` }} />
                <span className="sc-muted">{d.name}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="sc-panel sc-chart" style={{ flex: '1 1 280px' }}>
          <h2>Follow-ups</h2>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span className="sc-num" style={{ fontSize: 44 }}>{due}</span><span style={{ color: 'var(--sc-soft)' }}>due today</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <span className="sc-num" style={{ fontSize: 44, color: overdue ? 'var(--sc-orange)' : undefined }}>{overdue}</span>
            <span style={{ color: 'var(--sc-soft)' }}>overdue</span>
          </div>
          <button type="button" className="sc-btn" style={{ marginTop: 'auto' }} onClick={onOpenFollowUps}>Open the queue</button>
        </section>
      </div>

      <div className="sc-dash-row">
        <section className="sc-panel sc-chart" style={{ flex: '2 1 520px' }}>
          <h2>Which sources are paying off</h2>
          <div className="sc-table-wrap">
            <table className="sc-table">
              <thead>
                <tr>
                  <th scope="col">SOURCE</th><th scope="col">LEADS</th><th scope="col">BUSINESSES</th>
                  <th scope="col">CONTACTED</th><th scope="col">MEETINGS</th><th scope="col">WON</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((s) => (
                  <tr key={s.id}>
                    <th scope="row">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <span className="sc-dot" aria-hidden="true" style={{ background: cockpit.sourceInfo(s.id).color }} />{s.name}
                      </span>
                    </th>
                    <td>{s.prospectCount}</td>
                    <td>{businesses.filter((p) => p.sourceId === s.id).length}</td>
                    <td>{count(REACHED.Contacted, s.id)}</td>
                    <td>{count(REACHED.Meeting, s.id)}</td>
                    <td>{count(['WON'], s.id)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {sources.length === 0 && <div className="sc-muted">No sources imported yet.</div>}
        </section>

        <section className="sc-panel sc-chart" style={{ flex: '1 1 340px' }}>
          <h2>What leads need</h2>
          {needs.map((x) => <HBar key={x.name} name={x.name} n={x.n} max={needMax} />)}
          <div className="sc-muted" style={{ fontSize: 13 }}>Counts only leads whose profile has been matched to a service.</div>
        </section>
      </div>
    </>
  );
}
