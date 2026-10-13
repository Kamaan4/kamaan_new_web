import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { prospectsApi, type LeadSourceRow, type ProspectActivityRow, type ProspectRow } from '../../utils/api';
import { displayName, otherSources, sourceColor } from './logic';
import type { Cockpit } from './parts';
import QueueView from './QueueView';
import BoardView from './BoardView';
import CallView from './CallView';
import DashboardView from './DashboardView';
import './cockpit.css';

type View = 'queue' | 'board' | 'call' | 'dashboard';
const VIEWS: { id: View; label: string }[] = [
  { id: 'queue', label: 'Queue' },
  { id: 'board', label: 'Board' },
  { id: 'call', label: 'Call mode' },
  { id: 'dashboard', label: 'Dashboard' },
];

export default function SalesCockpit() {
  const [params, setParams] = useSearchParams();
  const view: View = VIEWS.some((v) => v.id === params.get('view')) ? (params.get('view') as View) : 'queue';
  const setView = (v: View) => setParams(v === 'queue' ? {} : { view: v });

  const [sources, setSources] = useState<LeadSourceRow[]>([]);
  const [prospects, setProspects] = useState<ProspectRow[]>([]);
  const [activities, setActivities] = useState<ProspectActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [s, p, a] = await Promise.all([prospectsApi.sources(), prospectsApi.list(), prospectsApi.recentActivities()]);
      setSources(s);
      setProspects(p);
      setActivities(a);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load the cockpit');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const fail = (e: unknown, fallback: string) => setError(e instanceof Error ? e.message : fallback);
  const replace = (row: ProspectRow) => setProspects((prev) => prev.map((p) => (p.id === row.id ? row : p)));

  const cockpit: Cockpit = useMemo(() => {
    const index = new Map(sources.map((s, i) => [s.id, i]));
    return {
      prospects,
      sources,
      activities,
      alsoIn: otherSources(prospects),
      sourceInfo: (id) => {
        const s = sources.find((x) => x.id === id);
        return { name: s?.name ?? 'Unknown source', color: sourceColor(s, index.get(id) ?? 0) };
      },
      patch: async (id, data) => {
        try {
          replace(await prospectsApi.update(id, data));
          // A stage change writes a history entry on the server; pick it up for the timeline.
          if (data.status !== undefined) setActivities(await prospectsApi.recentActivities());
        } catch (e) {
          fail(e, 'Save failed');
        }
      },
      log: async (id, data) => {
        try {
          const { activity, prospect } = await prospectsApi.log(id, data);
          replace(prospect);
          setActivities((prev) => [activity, ...prev]);
        } catch (e) {
          fail(e, 'Save failed');
          throw e;
        }
      },
      remove: async (p) => {
        if (!window.confirm(`Remove ${displayName(p)} from your leads? This cannot be undone.`)) return;
        try {
          await prospectsApi.delete(p.id);
          setProspects((prev) => prev.filter((x) => x.id !== p.id));
        } catch (e) {
          fail(e, 'Delete failed');
        }
      },
    };
  }, [prospects, sources, activities]);

  const onFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImporting(true);
    setError(null);
    setNotice(null);
    try {
      let data: unknown;
      try {
        data = JSON.parse(await file.text());
      } catch {
        throw new Error('That file could not be read. Pick a prospect list file (ending in .json).');
      }
      const r = await prospectsApi.importFile(data);
      setNotice(`Imported "${r.sourceName}": ${r.created} new, ${r.updated} updated${r.skipped ? `, ${r.skipped} skipped` : ''}.` +
          (r.inOtherSources ? ` ${r.inOtherSources} of them are already in another source and are flagged as duplicates.` : ''));
      await load();
    } catch (err) {
      fail(err, 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  const renameSource = async (id: string) => {
    const source = sources.find((s) => s.id === id);
    const name = source && window.prompt('Source name', source.name);
    if (!source || !name || name.trim() === source.name) return;
    try {
      await prospectsApi.updateSource(id, { name });
      await load();
    } catch (e) {
      fail(e, 'Rename failed');
    }
  };

  const deleteSource = async (id: string) => {
    const source = sources.find((s) => s.id === id);
    if (!source) return;
    if (!window.confirm(`Delete the source "${source.name}" and all ${source.prospectCount} leads from it? This cannot be undone.`)) return;
    try {
      await prospectsApi.deleteSource(id);
      await load();
    } catch (e) {
      fail(e, 'Delete failed');
    }
  };

  const openInQueue = (id: string) => {
    const p = prospects.find((x) => x.id === id);
    setSelectedId(id);
    setProfileOpen(true);
    // Searching by name guarantees the lead is in the visible list whatever filters are on.
    setSearch(p ? displayName(p) : '');
    setView('queue');
  };

  return (
    <div className="sc">
      <header className="sc-header">
        <span className="sc-title">Sales cockpit</span>
        <div className="sc-search">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ff6a3d" strokeWidth="2.2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
          </svg>
          <label htmlFor="sc-search" style={{ position: 'absolute', left: -9999 }}>Search leads</label>
          <input
            id="sc-search"
            type="search"
            placeholder="Search name, business, phone, what they wanted"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              if (view !== 'queue') setView('queue');
            }}
          />
        </div>
        <nav className="sc-tabs" aria-label="Views">
          {VIEWS.map((v) => (
            <button key={v.id} type="button" className={`sc-tab${view === v.id ? ' is-on' : ''}`} aria-current={view === v.id ? 'page' : undefined} onClick={() => setView(v.id)}>
              {v.label}
            </button>
          ))}
        </nav>
        <button type="button" className="sc-btn" disabled={importing} onClick={() => fileInput.current?.click()}>
          {importing ? 'Importing…' : 'Import source'}
        </button>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={onFilePicked} />
      </header>

      {error && (
        <div className="sc-alert" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}
      {notice && (
        <div className="sc-alert is-ok" role="status">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)}>Dismiss</button>
        </div>
      )}

      {loading ? (
        <div className="sc-body"><div className="sc-empty" style={{ flex: 1 }}>Loading your leads…</div></div>
      ) : view === 'board' ? (
        <BoardView cockpit={cockpit} onOpen={openInQueue} />
      ) : view === 'call' ? (
        <CallView cockpit={cockpit} onBack={() => setView('queue')} />
      ) : view === 'dashboard' ? (
        <DashboardView cockpit={cockpit} onOpenFollowUps={() => setView('queue')} />
      ) : (
        <QueueView
          cockpit={cockpit}
          search={search}
          selectedId={selectedId}
          onSelect={setSelectedId}
          profileOpen={profileOpen}
          onProfileOpen={setProfileOpen}
          onStartCalling={() => setView('call')}
          onRenameSource={renameSource}
          onDeleteSource={deleteSource}
        />
      )}
    </div>
  );
}
